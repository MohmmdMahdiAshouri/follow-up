import { z } from "zod";
import { getDb } from "@/db/connection";
import { getSession } from "@/server/auth";
import { handleError, ok, requireApiAuth } from "@/server/api-helpers";

export async function GET() {
  try {
    const user = await getSession();
    if (!user) return ok({ user: null });
    return ok({ user });
  } catch (err) {
    return handleError(err);
  }
}

const prefsSchema = z.object({
  preferredLocale: z.enum(["fa", "en"]).optional(),
  preferredCalendar: z.enum(["jalali", "gregorian"]).optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await requireApiAuth();
    const body = prefsSchema.parse(await req.json());
    const db = getDb();
    if (body.preferredLocale) {
      db.prepare("UPDATE users SET preferred_locale = ? WHERE id = ?").run(body.preferredLocale, user.id);
    }
    if (body.preferredCalendar) {
      db.prepare("UPDATE users SET preferred_calendar = ? WHERE id = ?").run(body.preferredCalendar, user.id);
    }
    return ok({ user: await getSession() });
  } catch (err) {
    return handleError(err);
  }
}
