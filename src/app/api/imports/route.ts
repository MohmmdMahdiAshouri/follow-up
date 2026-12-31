import { z } from "zod";
import { getDb, safeJsonParse } from "@/db/connection";
import { normalizeIranPhone } from "@/lib/utils";
import { handleError, newId, ok, requireClinicPermission } from "@/server/api-helpers";
import { logAudit, pushNotification } from "@/server/audit";
import { mapImportJob } from "@/server/mappers";

const importSchema = z.object({
  entityType: z.enum(["patients", "appointments", "service_records"]),
  fileName: z.string().min(1),
  sourceLabel: z.string().min(1).default("فایل واردشده"),
  duplicateStrategy: z.enum(["skip", "update", "manual_review"]).default("skip"),
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(2000),
  saveMappingName: z.string().optional(),
  columnMap: z.record(z.string(), z.string()).optional(),
});

export async function GET() {
  try {
    const { clinicId } = await requireClinicPermission("patients", "view");
    const db = getDb();
    const jobs = (
      db.prepare("SELECT j.*, u.full_name as created_by_name FROM import_jobs j LEFT JOIN users u ON u.id = j.created_by_id WHERE j.clinic_id = ? ORDER BY j.created_at DESC LIMIT 50").all(clinicId) as Record<string, unknown>[]
    ).map(mapImportJob);
    const mappings = (
      db.prepare("SELECT * FROM import_mappings WHERE clinic_id = ? ORDER BY created_at DESC").all(clinicId) as Record<string, unknown>[]
    ).map((m) => ({
      id: String(m.id),
      clinicId: String(m.clinic_id),
      name: String(m.name),
      entityType: String(m.entity_type),
      columnMap: safeJsonParse<Record<string, string>>(String(m.column_map_json), {}),
      createdAt: String(m.created_at),
    }));
    return ok({ jobs, mappings });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request) {
  try {
    const { user, clinicId } = await requireClinicPermission("patients", "create", { writable: true });
    const body = importSchema.parse(await req.json());
    const db = getDb();
    const now = new Date().toISOString();
    const jobId = newId("imp");
    const dataSource = body.fileName.toLowerCase().endsWith(".csv") ? "csv_import" : "excel_import";

    let validRows = 0;
    let importedRows = 0;
    let updatedRows = 0;
    let skippedDuplicates = 0;
    const errors: { rowNumber: number; field: string; message: string; rawValue: string }[] = [];

    // NOTE: Spec requirement — Historical imported records MUST NOT trigger SMS or automation execution!
    db.exec("BEGIN IMMEDIATE");
    try {
      for (let idx = 0; idx < body.rows.length; idx++) {
        const row = body.rows[idx] ?? {};
        const rowNumber = idx + 2;

        if (body.entityType === "patients") {
          const fullName = String(row.fullName ?? "").trim();
          const phone = normalizeIranPhone(String(row.phone ?? ""));
          if (!fullName) {
            errors.push({ rowNumber, field: "fullName", message: "نام بیمار الزامی است", rawValue: "" });
            continue;
          }
          if (phone.length < 10) {
            errors.push({ rowNumber, field: "phone", message: "شماره موبایل معتبر نیست", rawValue: String(row.phone ?? "") });
            continue;
          }
          validRows++;
          const existing = db.prepare("SELECT id FROM patients WHERE clinic_id = ? AND phone = ? LIMIT 1").get(clinicId, phone) as { id: string } | undefined;
          if (existing) {
            if (body.duplicateStrategy === "update") {
              db.prepare("UPDATE patients SET full_name = ?, lead_source = COALESCE(NULLIF(?, ''), lead_source), updated_at = ? WHERE id = ?").run(
                fullName, String(row.leadSource ?? ""), now, existing.id,
              );
              updatedRows++;
            } else {
              skippedDuplicates++;
            }
            continue;
          }
          const status = ["lead", "active", "follow_up_required", "inactive", "archived"].includes(String(row.status ?? ""))
            ? String(row.status)
            : "inactive";
          db.prepare(`
            INSERT INTO patients (id, clinic_id, full_name, phone, status, lead_source, tags_json, internal_notes, data_source, import_job_id, imported_at, created_by_id, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, '["ایمپورت‌شده"]', ?, ?, ?, ?, ?, ?, ?)
          `).run(
            newId("pat"), clinicId, fullName, phone, status,
            String(row.leadSource ?? body.sourceLabel), row.notes ? String(row.notes) : null,
            dataSource, jobId, now, user.id, now, now,
          );
          importedRows++;
        } else {
          // Appointments or Service Records import
          const phone = normalizeIranPhone(String(row.patientPhone ?? row.phone ?? ""));
          const patient = phone
            ? (db.prepare("SELECT id FROM patients WHERE clinic_id = ? AND phone = ? LIMIT 1").get(clinicId, phone) as { id: string } | undefined)
            : undefined;
          if (!patient) {
            errors.push({ rowNumber, field: "patientPhone", message: "بیمار با این شماره موبایل یافت نشد", rawValue: phone });
            continue;
          }
          validRows++;
          if (body.entityType === "appointments") {
            const date = String(row.date ?? "").trim() || now.slice(0, 10);
            const startTime = String(row.startTime ?? "10:00").trim();
            db.prepare(`
              INSERT INTO appointments (id, clinic_id, patient_id, service_ids_json, date, start_time, end_time, duration_minutes, status, notes, data_source, import_job_id, imported_at, created_by_id, created_at, updated_at)
              VALUES (?, ?, ?, '[]', ?, ?, '10:30', 30, 'completed', ?, ?, ?, ?, ?, ?, ?)
            `).run(newId("apt"), clinicId, patient.id, date, startTime, `منبع: ${body.sourceLabel}`, dataSource, jobId, now, user.id, now, now);
            importedRows++;
          } else {
            const srvName = String(row.serviceName ?? "").trim();
            const srv = db.prepare("SELECT id FROM services WHERE clinic_id = ? AND name LIKE ? LIMIT 1").get(clinicId, `%${srvName}%`) as { id: string } | undefined
              ?? db.prepare("SELECT id FROM services WHERE clinic_id = ? LIMIT 1").get(clinicId) as { id: string } | undefined;
            if (!srv) {
              errors.push({ rowNumber, field: "serviceName", message: "خدمت مرتبط یافت نشد", rawValue: srvName });
              continue;
            }
            const visId = newId("vis");
            db.prepare(`
              INSERT INTO visits (id, clinic_id, patient_id, visit_type, visited_at, summary, status, data_source, import_job_id, created_by_id, created_at, updated_at)
              VALUES (?, ?, ?, 'quick', ?, ?, 'completed', ?, ?, ?, ?, ?)
            `).run(visId, clinicId, patient.id, now, `ایمپورت از ${body.sourceLabel}`, dataSource, jobId, user.id, now, now);
            db.prepare(`
              INSERT INTO service_records (id, clinic_id, visit_id, patient_id, service_id, performed_at, status, custom_field_values_json, notes, is_clinical_approved, data_source, created_by_id, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, 'completed', '[]', ?, 1, ?, ?, ?, ?)
            `).run(newId("sr"), clinicId, visId, patient.id, srv.id, now, String(row.notes ?? body.sourceLabel), dataSource, user.id, now, now);
            importedRows++;
          }
        }
      }

      const jobStatus = errors.length === 0 ? "completed" : importedRows + updatedRows > 0 ? "completed_with_errors" : "failed";
      db.prepare(`
        INSERT INTO import_jobs (id, clinic_id, entity_type, file_name, source_label, duplicate_strategy, status, total_rows, valid_rows, imported_rows, updated_rows, skipped_duplicates, invalid_rows, errors_json, created_by_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        jobId, clinicId, body.entityType, body.fileName, body.sourceLabel, body.duplicateStrategy,
        jobStatus, body.rows.length, validRows, importedRows, updatedRows, skippedDuplicates,
        errors.length, JSON.stringify(errors), user.id, now,
      );

      if (body.saveMappingName && body.columnMap) {
        db.prepare(`
          INSERT INTO import_mappings (id, clinic_id, name, entity_type, column_map_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(newId("map"), clinicId, body.saveMappingName, body.entityType, JSON.stringify(body.columnMap), now);
      }

      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    pushNotification({
      clinicId,
      userId: user.id,
      type: errors.length > 0 && importedRows === 0 ? "import_failed" : "import_completed",
      title: `تکمیل ایمپورت ${body.fileName}`,
      message: `${importedRows} رکورد جدید، ${updatedRows} به‌روزرسانی، ${skippedDuplicates} تکراری، ${errors.length} نامعتبر. (بدون ارسال پیامک خودکار)`,
      linkUrl: "/app/import/history",
    });

    logAudit({
      clinicId,
      user,
      action: "import.execute",
      category: "patients",
      entityType: "import_job",
      entityId: jobId,
      summary: `ایمپورت ${body.fileName}: ${importedRows} جدید، ${errors.length} خطا`,
      severity: "warning",
    });

    const jobRow = db.prepare("SELECT j.*, u.full_name as created_by_name FROM import_jobs j LEFT JOIN users u ON u.id = j.created_by_id WHERE j.id = ?").get(jobId) as Record<string, unknown>;
    return ok({ job: mapImportJob(jobRow) }, undefined, 201);
  } catch (err) {
    return handleError(err);
  }
}
