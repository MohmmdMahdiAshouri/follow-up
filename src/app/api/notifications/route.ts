import { z } from "zod";
import { getDb } from "@/db/connection";
import { handleError, ok, requireApiAuth } from "@/server/api-helpers";
import { mapNotification } from "@/server/mappers";

export async function GET(req: Request) {
  try {
    const user = await requireApiAuth();
    const url = new URL(req.url);
    const filter = url.searchParams.get("filter") ?? "all"; // all | unread
    const db = getDb();

    const where = ["user_id = ?"];
    const params: string[] = [user.id];
    if (filter === "unread") where.push("is_read = 0");

    const rows = db
      .prepare(`SELECT * FROM notifications WHERE ${where.join(" AND ")} ORDER BY created_at DESC LIMIT 60`)
      .all(...params) as Record<string, unknown>[];
    const unreadCount = (db.prepare("SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0").get(user.id) as { cnt: number }).cnt;

    return ok({ items: rows.map(mapNotification), unreadCount });
  } catch (err) {
    return handleError(err);
  }
}

const patchSchema = z.object({
  id: z.string().optional(),
  markAllRead: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await requireApiAuth();
    const body = patchSchema.parse(await req.json());
    const db = getDb();
    if (body.markAllRead) {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(user.id);
    } else if (body.id) {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(body.id, user.id);
    }
    const unreadCount = (db.prepare("SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0").get(user.id) as { cnt: number }).cnt;
    return ok({ unreadCount });
  } catch (err) {
    return handleError(err);
  }
}
