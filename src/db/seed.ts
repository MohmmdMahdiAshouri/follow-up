import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  MOCK_ACTIVITIES,
  MOCK_APPOINTMENTS,
  MOCK_AUDIT_LOGS,
  MOCK_AUTOMATION_EXECUTIONS,
  MOCK_AUTOMATION_RULES,
  MOCK_CLINICS,
  MOCK_COMMUNICATIONS,
  MOCK_FOLLOW_UPS,
  MOCK_IMPORT_JOBS,
  MOCK_IMPORT_MAPPINGS,
  MOCK_INVOICES,
  MOCK_MESSAGE_TEMPLATES,
  MOCK_NOTIFICATIONS,
  MOCK_PATIENT_NOTES,
  MOCK_PATIENTS,
  MOCK_PAYMENTS,
  MOCK_PLANS,
  MOCK_PLATFORM_SETTINGS,
  MOCK_ROLES,
  MOCK_SERVICE_CATEGORIES,
  MOCK_SERVICE_CUSTOM_FIELDS,
  MOCK_SERVICE_RECORDS,
  MOCK_SERVICES,
  MOCK_SMS_PROVIDERS,
  MOCK_STAFF_INVITATIONS,
  MOCK_SUBSCRIPTIONS,
  MOCK_USERS,
  MOCK_VISITS,
  createDefaultClinicSettings,
} from "@/mock";

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM clinics").get() as { cnt: number };
  if (row && row.cnt > 0) return;

  const defaultPassHash = hashPasswordSync("ClinicFlow@1404");

  db.exec("BEGIN IMMEDIATE");
  try {
    const insClinic = db.prepare(`
      INSERT INTO clinics (id, name, name_en, type, status, phone, email, address, city, time_zone, default_locale, default_calendar, currency, logo_url, onboarding_completed, onboarding_step, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of MOCK_CLINICS) {
      insClinic.run(
        c.id, c.name, c.nameEn, c.type, c.status, c.phone, c.email, c.address, c.city,
        c.timeZone, c.defaultLocale, c.defaultCalendar, c.currency, c.logoUrl ?? null,
        c.onboardingCompleted ? 1 : 0, c.onboardingStep, c.createdAt, c.updatedAt,
      );
    }

    const insRole = db.prepare(`
      INSERT INTO roles (id, clinic_id, key, name, name_en, description, is_system, permissions_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of MOCK_ROLES) {
      insRole.run(
        r.id, r.clinicId, r.key, r.name, r.nameEn, r.description, r.isSystem ? 1 : 0,
        JSON.stringify(r.permissions), r.createdAt, r.updatedAt,
      );
    }

    const insUser = db.prepare(`
      INSERT INTO users (id, clinic_id, email, password_hash, full_name, phone, avatar_url, role_key, role_id, is_active, is_verified, is_also_doctor, specialty, preferred_locale, preferred_calendar, last_login_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const u of MOCK_USERS) {
      insUser.run(
        u.id, u.clinicId, u.email.toLowerCase(), defaultPassHash, u.fullName, u.phone,
        u.avatarUrl ?? null, u.roleKey, u.roleId, u.isActive ? 1 : 0, u.isVerified ? 1 : 0,
        u.isAlsoDoctor ? 1 : 0, u.specialty ?? null, u.preferredLocale, u.preferredCalendar,
        u.lastLoginAt ?? null, u.createdAt,
      );
    }

    const insPlan = db.prepare(`
      INSERT INTO plans (id, key, name, name_en, description, monthly_price_toman, yearly_price_toman, trial_days, is_active, is_popular, features_json, limits_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of MOCK_PLANS) {
      insPlan.run(
        p.id, p.key, p.name, p.nameEn, p.description, p.monthlyPriceToman, p.yearlyPriceToman,
        p.trialDays, p.isActive ? 1 : 0, p.isPopular ? 1 : 0,
        JSON.stringify(p.features), JSON.stringify(p.limits), p.createdAt, p.updatedAt,
      );
    }

    const insSub = db.prepare(`
      INSERT INTO subscriptions (id, clinic_id, plan_id, billing_period, status, starts_at, expires_at, renews_at, grace_period_days, grace_ends_at, is_sample_data, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of MOCK_SUBSCRIPTIONS) {
      insSub.run(
        s.id, s.clinicId, s.planId, s.billingPeriod, s.status, s.startsAt, s.expiresAt,
        s.renewsAt ?? null, s.gracePeriodDays, s.graceEndsAt ?? null,
        s.isSampleData ? 1 : 0, s.createdAt, s.updatedAt,
      );
    }

    const insPay = db.prepare(`
      INSERT INTO payments (id, clinic_id, subscription_id, plan_id, amount_toman, method, status, reference_code, receipt_note, reviewed_by_id, reviewed_at, review_note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of MOCK_PAYMENTS) {
      insPay.run(
        p.id, p.clinicId, p.subscriptionId, p.planId, p.amountToman, p.method, p.status,
        p.referenceCode, p.receiptNote ?? null, p.reviewedById ?? null, p.reviewedAt ?? null,
        p.reviewNote ?? null, p.createdAt,
      );
    }

    const insInv = db.prepare(`
      INSERT INTO invoices (id, clinic_id, invoice_number, payment_id, plan_name, billing_period, amount_toman, status, issued_at, due_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const i of MOCK_INVOICES) {
      insInv.run(i.id, i.clinicId, i.invoiceNumber, i.paymentId ?? null, i.planName, i.billingPeriod, i.amountToman, i.status, i.issuedAt, i.dueAt);
    }

    const insCat = db.prepare(`
      INSERT INTO service_categories (id, clinic_id, name, name_en, description, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of MOCK_SERVICE_CATEGORIES) {
      insCat.run(c.id, c.clinicId, c.name, c.nameEn, c.description, c.sortOrder, c.createdAt);
    }

    const insSrv = db.prepare(`
      INSERT INTO services (id, clinic_id, category_id, name, name_en, description, default_duration_minutes, default_price, assigned_specialist_ids_json, requires_appointment, requires_specialist, follow_up_enabled, default_follow_up_days, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of MOCK_SERVICES) {
      insSrv.run(
        s.id, s.clinicId, s.categoryId, s.name, s.nameEn, s.description, s.defaultDurationMinutes,
        s.defaultPrice ?? null, JSON.stringify(s.assignedSpecialistIds),
        s.requiresAppointment ? 1 : 0, s.requiresSpecialist ? 1 : 0,
        s.followUpEnabled ? 1 : 0, s.defaultFollowUpDays ?? null, s.status, s.createdAt, s.updatedAt,
      );
    }

    const insCf = db.prepare(`
      INSERT INTO service_custom_fields (id, clinic_id, service_id, label, key, type, required, options_json, placeholder, sort_order, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of MOCK_SERVICE_CUSTOM_FIELDS) {
      insCf.run(
        f.id, f.clinicId, f.serviceId, f.label, f.key, f.type, f.required ? 1 : 0,
        JSON.stringify(f.options), f.placeholder ?? null, f.sortOrder, f.isActive ? 1 : 0, f.createdAt,
      );
    }

    const insPat = db.prepare(`
      INSERT INTO patients (id, clinic_id, full_name, phone, national_code, birth_date, gender, email, address, status, lead_source, assigned_staff_id, tags_json, internal_notes, last_visit_at, next_follow_up_at, data_source, import_job_id, imported_at, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of MOCK_PATIENTS) {
      insPat.run(
        p.id, p.clinicId, p.fullName, p.phone, p.nationalCode ?? null, p.birthDate ?? null,
        p.gender ?? null, p.email ?? null, p.address ?? null, p.status, p.leadSource,
        p.assignedStaffId ?? null, JSON.stringify(p.tags), p.internalNotes ?? null,
        p.lastVisitAt ?? null, p.nextFollowUpAt ?? null, p.dataSource, p.importJobId ?? null,
        p.importedAt ?? null, p.createdById ?? null, p.createdAt, p.updatedAt,
      );
    }

    const insNote = db.prepare(`
      INSERT INTO patient_notes (id, clinic_id, patient_id, content, is_pinned, created_by_id, created_by_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const n of MOCK_PATIENT_NOTES) {
      insNote.run(n.id, n.clinicId, n.patientId, n.content, n.isPinned ? 1 : 0, n.createdById, n.createdByName, n.createdAt);
    }

    const insApt = db.prepare(`
      INSERT INTO appointments (id, clinic_id, patient_id, service_ids_json, specialist_id, date, start_time, end_time, duration_minutes, room, status, notes, data_source, import_job_id, imported_at, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of MOCK_APPOINTMENTS) {
      insApt.run(
        a.id, a.clinicId, a.patientId, JSON.stringify(a.serviceIds), a.specialistId ?? null,
        a.date, a.startTime, a.endTime, a.durationMinutes, a.room ?? null, a.status,
        a.notes ?? null, a.dataSource, a.importJobId ?? null, a.importedAt ?? null,
        a.createdById ?? null, a.createdAt, a.updatedAt,
      );
    }

    const insVisit = db.prepare(`
      INSERT INTO visits (id, clinic_id, patient_id, related_appointment_id, visit_type, visited_at, chief_complaint, summary, status, data_source, import_job_id, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const v of MOCK_VISITS) {
      insVisit.run(
        v.id, v.clinicId, v.patientId, v.relatedAppointmentId ?? null, v.visitType, v.visitedAt,
        v.chiefComplaint ?? null, v.summary ?? null, v.status, v.dataSource,
        v.importJobId ?? null, v.createdById ?? null, v.createdAt, v.updatedAt,
      );
    }

    const insSr = db.prepare(`
      INSERT INTO service_records (id, clinic_id, visit_id, patient_id, service_id, provider_id, related_appointment_id, performed_at, status, custom_field_values_json, notes, is_clinical_approved, data_source, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const sr of MOCK_SERVICE_RECORDS) {
      insSr.run(
        sr.id, sr.clinicId, sr.visitId, sr.patientId, sr.serviceId, sr.providerId ?? null,
        sr.relatedAppointmentId ?? null, sr.performedAt, sr.status, JSON.stringify(sr.customFieldValues),
        sr.notes ?? null, sr.isClinicalApproved ? 1 : 0, sr.dataSource, sr.createdById ?? null,
        sr.createdAt, sr.updatedAt,
      );
    }

    const insFu = db.prepare(`
      INSERT INTO follow_ups (id, clinic_id, patient_id, title, description, category, due_date, assigned_to_id, priority, status, outcome, source, automation_rule_id, related_service_id, related_appointment_id, internal_notes, completed_at, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of MOCK_FOLLOW_UPS) {
      insFu.run(
        f.id, f.clinicId, f.patientId, f.title, f.description, f.category, f.dueDate,
        f.assignedToId ?? null, f.priority, f.status, f.outcome ?? null, f.source,
        f.automationRuleId ?? null, f.relatedServiceId ?? null, f.relatedAppointmentId ?? null,
        f.internalNotes ?? null, f.completedAt ?? null, f.createdById ?? null, f.createdAt, f.updatedAt,
      );
    }

    const insAct = db.prepare(`
      INSERT INTO activities (id, clinic_id, entity_type, entity_id, patient_id, event_type, title, description, metadata_json, actor_id, actor_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of MOCK_ACTIVITIES) {
      insAct.run(a.id, a.clinicId, a.entityType, a.entityId, a.patientId ?? null, a.eventType, a.title, a.description, a.metadata ? JSON.stringify(a.metadata) : null, a.actorId ?? null, a.actorName, a.createdAt);
    }

    const insRule = db.prepare(`
      INSERT INTO automation_rules (id, clinic_id, name, description, trigger_event, condition_group_json, delay_config_json, actions_json, status, execution_count, failure_count, last_run_at, created_by_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of MOCK_AUTOMATION_RULES) {
      insRule.run(
        r.id, r.clinicId, r.name, r.description, r.trigger,
        JSON.stringify(r.conditionGroup), JSON.stringify(r.delayConfig), JSON.stringify(r.actions),
        r.status, r.executionCount, r.failureCount, r.lastRunAt ?? null, r.createdById ?? null,
        r.createdAt, r.updatedAt,
      );
    }

    const insExec = db.prepare(`
      INSERT INTO automation_executions (id, clinic_id, rule_id, rule_name, patient_id, trigger_event, entity_type, entity_id, idempotency_key, status, action_results_json, failure_reason, next_scheduled_at, retry_count, executed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const e of MOCK_AUTOMATION_EXECUTIONS) {
      insExec.run(
        e.id, e.clinicId, e.ruleId, e.ruleName, e.patientId ?? null, e.trigger, e.entityType,
        e.entityId, e.idempotencyKey, e.status, JSON.stringify(e.actionResults),
        e.failureReason ?? null, e.nextScheduledAt ?? null, e.retryCount, e.executedAt,
      );
    }

    const insTpl = db.prepare(`
      INSERT INTO message_templates (id, clinic_id, name, category, channel, body, variables_json, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of MOCK_MESSAGE_TEMPLATES) {
      insTpl.run(t.id, t.clinicId, t.name, t.category, t.channel, t.body, JSON.stringify(t.variables), t.isActive ? 1 : 0, t.createdAt, t.updatedAt);
    }

    const insProv = db.prepare(`
      INSERT INTO sms_providers (id, clinic_id, provider_key, provider_name, api_key_placeholder, sender_number, is_configured, connection_status, last_tested_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of MOCK_SMS_PROVIDERS) {
      insProv.run(p.id, p.clinicId, p.providerKey, p.providerName, p.apiKeyPlaceholder, p.senderNumber, p.isConfigured ? 1 : 0, p.connectionStatus, p.lastTestedAt ?? null, p.updatedAt);
    }

    const insComm = db.prepare(`
      INSERT INTO communications (id, clinic_id, patient_id, channel, direction, content, delivery_status, contact_outcome, related_follow_up_id, template_id, employee_id, provider_name, failure_reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of MOCK_COMMUNICATIONS) {
      insComm.run(c.id, c.clinicId, c.patientId, c.channel, c.direction, c.content, c.deliveryStatus, c.contactOutcome ?? null, c.relatedFollowUpId ?? null, c.templateId ?? null, c.employeeId ?? null, c.providerName ?? null, c.failureReason ?? null, c.createdAt);
    }

    const insNotif = db.prepare(`
      INSERT INTO notifications (id, clinic_id, user_id, type, title, message, link_url, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const n of MOCK_NOTIFICATIONS) {
      insNotif.run(n.id, n.clinicId, n.userId, n.type, n.title, n.message, n.linkUrl ?? null, n.isRead ? 1 : 0, n.createdAt);
    }

    const insMap = db.prepare(`
      INSERT INTO import_mappings (id, clinic_id, name, entity_type, column_map_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const m of MOCK_IMPORT_MAPPINGS) {
      insMap.run(m.id, m.clinicId, m.name, m.entityType, JSON.stringify(m.columnMap), m.createdAt);
    }

    const insImp = db.prepare(`
      INSERT INTO import_jobs (id, clinic_id, entity_type, file_name, source_label, duplicate_strategy, status, total_rows, valid_rows, imported_rows, updated_rows, skipped_duplicates, invalid_rows, errors_json, created_by_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const j of MOCK_IMPORT_JOBS) {
      insImp.run(j.id, j.clinicId, j.entityType, j.fileName, j.sourceLabel, j.duplicateStrategy, j.status, j.totalRows, j.validRows, j.importedRows, j.updatedRows, j.skippedDuplicates, j.invalidRows, JSON.stringify(j.errors), j.createdById, j.createdAt);
    }

    const insInvite = db.prepare(`
      INSERT INTO staff_invitations (id, clinic_id, email, full_name, phone, role_id, status, invited_by_id, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const i of MOCK_STAFF_INVITATIONS) {
      insInvite.run(i.id, i.clinicId, i.email, i.fullName, i.phone, i.roleId, i.status, i.invitedById, i.expiresAt, i.createdAt);
    }

    const insSettings = db.prepare(`
      INSERT INTO clinic_settings (clinic_id, settings_json, updated_at)
      VALUES (?, ?, ?)
    `);
    const insOnboarding = db.prepare(`
      INSERT INTO onboarding_progress (clinic_id, current_step, completed_steps_json, skipped_steps_json, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const c of MOCK_CLINICS) {
      const settings = createDefaultClinicSettings(c.id);
      insSettings.run(c.id, JSON.stringify(settings), settings.updatedAt);
      insOnboarding.run(
        c.id,
        c.onboardingCompleted ? 11 : c.onboardingStep,
        JSON.stringify(c.onboardingCompleted ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [1, 2, 3, 4]),
        JSON.stringify([]),
        c.updatedAt,
      );
    }

    const insAudit = db.prepare(`
      INSERT INTO audit_logs (id, clinic_id, user_id, user_name, user_role, action, category, entity_type, entity_id, summary, severity, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of MOCK_AUDIT_LOGS) {
      insAudit.run(a.id, a.clinicId, a.userId ?? null, a.userName, a.userRole, a.action, a.category, a.entityType, a.entityId ?? null, a.summary, a.severity, a.createdAt);
    }

    db.prepare(`
      INSERT INTO platform_settings (id, settings_json, updated_at) VALUES (?, ?, ?)
    `).run("default", JSON.stringify(MOCK_PLATFORM_SETTINGS), MOCK_PLATFORM_SETTINGS.updatedAt);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
