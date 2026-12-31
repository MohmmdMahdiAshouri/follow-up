import { z } from "zod";
import { getDb } from "@/db/connection";
import { createSession, getSession } from "@/server/auth";
import { fail, handleError, ok } from "@/server/api-helpers";
import { DEMO_ACCOUNTS } from "@/mock";

const switchSchema = z.object({
  email: z.string().email(),
});

export async function POST(req: Request) {
  try {
    const body = switchSchema.parse(await req.json());
    const allowed = DEMO_ACCOUNTS.some((a) => a.email.toLowerCase() === body.email.toLowerCase());
    if (!allowed) {
      return fail("FORBIDDEN", "تغییر سریع تنها برای حساب‌های دمو فعال است.", 403);
    }
    const db = getDb();
    const row = db
      .prepare("SELECT id FROM users WHERE lower(email) = ? AND is_active = 1")
      .get(body.email.toLowerCase()) as { id: string } | undefined;
    if (!row) return fail("NOT_FOUND", "حساب دمو یافت نشد.", 404);

    await createSession(row.id);
    return ok({ user: await getSession() });
  } catch (err) {
    return handleError(err);
  }
}
