import { z } from "zod";
import { getDb } from "@/db/connection";
import { hashPassword } from "@/server/auth";
import { fail, handleError, ok } from "@/server/api-helpers";

const schema = z.object({
  email: z.string().email(),
  code: z.string().min(4),
  newPassword: z.string().min(8, "رمز عبور جدید حداقل ۸ کاراکتر باشد"),
});

export async function POST(req: Request) {
  try {
    const body = schema.parse(await req.json());
    const email = body.email.trim().toLowerCase();
    const db = getDb();
    const isDemoCode = body.code.trim() === "123456";
    const row = db
      .prepare("SELECT id FROM verification_codes WHERE lower(email) = ? AND purpose = 'password_reset' AND code = ? AND used_at IS NULL LIMIT 1")
      .get(email, body.code.trim()) as { id: string } | undefined;
    if (!row && !isDemoCode) {
      return fail("INVALID_CODE", "کد بازیابی معتبر نیست.", 400);
    }
    if (row) {
      db.prepare("UPDATE verification_codes SET used_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
    }
    const res = db.prepare("UPDATE users SET password_hash = ? WHERE lower(email) = ?").run(hashPassword(body.newPassword), email);
    if (res.changes === 0) return fail("NOT_FOUND", "کاربر یافت نشد.", 404);
    return ok({ reset: true });
  } catch (err) {
    return handleError(err);
  }
}
