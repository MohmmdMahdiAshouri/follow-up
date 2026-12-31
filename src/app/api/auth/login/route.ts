import { z } from "zod";
import { getDb } from "@/db/connection";
import { createSession, getSession, verifyPassword } from "@/server/auth";
import { fail, handleError, ok } from "@/server/api-helpers";
import { logAudit } from "@/server/audit";

const loginSchema = z.object({
  email: z.string().email("ایمیل معتبر وارد کنید"),
  password: z.string().min(6, "رمز عبور حداقل ۶ کاراکتر باشد"),
});

export async function POST(req: Request) {
  try {
    const body = loginSchema.parse(await req.json());
    const db = getDb();
    const row = db
      .prepare("SELECT * FROM users WHERE lower(email) = ?")
      .get(body.email.trim().toLowerCase()) as Record<string, unknown> | undefined;

    if (!row || Number(row.is_active) !== 1) {
      return fail("INVALID_CREDENTIALS", "ایمیل یا رمز عبور نادرست است.", 401);
    }
    if (!verifyPassword(body.password, String(row.password_hash))) {
      return fail("INVALID_CREDENTIALS", "ایمیل یا رمز عبور نادرست است.", 401);
    }

    await createSession(String(row.id));
    const user = await getSession();
    logAudit({
      clinicId: user?.clinicId ?? null,
      user,
      action: "auth.login",
      category: "auth",
      entityType: "user",
      entityId: user?.id,
      summary: `ورود موفق کاربر ${user?.fullName ?? body.email}`,
      severity: "info",
    });
    return ok({ user });
  } catch (err) {
    return handleError(err);
  }
}
