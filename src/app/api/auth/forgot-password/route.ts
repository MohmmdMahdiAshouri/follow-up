import { z } from "zod";
import { getDb } from "@/db/connection";
import { handleError, newId, ok } from "@/server/api-helpers";
import { addDaysIso } from "@/lib/date";

const schema = z.object({ email: z.string().email("ایمیل معتبر وارد کنید") });

export async function POST(req: Request) {
  try {
    const body = schema.parse(await req.json());
    const db = getDb();
    const email = body.email.trim().toLowerCase();
    const user = db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email);
    const demoCode = "123456";
    if (user) {
      db.prepare(`
        INSERT INTO verification_codes (id, email, purpose, code, expires_at, created_at)
        VALUES (?, ?, 'password_reset', ?, ?, ?)
      `).run(newId("ver"), email, demoCode, addDaysIso(new Date(), 1), new Date().toISOString());
    }
    return ok({
      sent: true,
      message: "در صورت وجود حساب کاربری، کد بازیابی صادر شد (کد دمو: 123456).",
      demoResetCode: demoCode,
    });
  } catch (err) {
    return handleError(err);
  }
}
