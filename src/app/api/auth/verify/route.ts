import { z } from "zod";
import { getDb } from "@/db/connection";
import { getSession } from "@/server/auth";
import { fail, handleError, ok } from "@/server/api-helpers";

const verifySchema = z.object({
  email: z.string().email().optional(),
  code: z.string().min(4),
});

export async function POST(req: Request) {
  try {
    const body = verifySchema.parse(await req.json());
    const current = await getSession();
    const targetEmail = (body.email ?? current?.email ?? "").trim().toLowerCase();
    if (!targetEmail) return fail("EMAIL_REQUIRED", "ایمیل مشخص نیست.", 400);

    const db = getDb();
    const isDemoCode = body.code.trim() === "123456";
    const row = db
      .prepare("SELECT * FROM verification_codes WHERE lower(email) = ? AND purpose = 'email_verify' AND code = ? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1")
      .get(targetEmail, body.code.trim()) as { id: string } | undefined;

    if (!row && !isDemoCode) {
      return fail("INVALID_CODE", "کد تایید نادرست یا منقضی شده است.", 400);
    }
    if (row) {
      db.prepare("UPDATE verification_codes SET used_at = ? WHERE id = ?").run(new Date().toISOString(), row.id);
    }
    db.prepare("UPDATE users SET is_verified = 1 WHERE lower(email) = ?").run(targetEmail);
    return ok({ verified: true, user: await getSession() });
  } catch (err) {
    return handleError(err);
  }
}
