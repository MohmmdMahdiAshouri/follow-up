import { getDb } from "@/db/connection";
import { normalizeIranPhone } from "@/lib/utils";
import { handleError, ok, requireClinicPermission } from "@/server/api-helpers";

export async function GET(req: Request) {
  try {
    const { clinicId } = await requireClinicPermission("patients", "view");
    const url = new URL(req.url);
    const rawPhone = url.searchParams.get("phone") ?? "";
    const excludeId = url.searchParams.get("excludeId") ?? "";
    const phone = normalizeIranPhone(rawPhone);
    if (phone.length < 8) return ok({ duplicates: [] });

    const db = getDb();
    const rows = db
      .prepare(
        "SELECT id, full_name as fullName, phone, status, created_at as createdAt FROM patients WHERE clinic_id = ? AND phone = ? AND id != ? LIMIT 5",
      )
      .all(clinicId, phone, excludeId);
    return ok({ duplicates: rows });
  } catch (err) {
    return handleError(err);
  }
}
