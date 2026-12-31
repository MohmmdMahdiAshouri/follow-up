import { getDb } from "@/db/connection";
import { ok } from "@/server/api-helpers";

export async function GET() {
  const db = getDb();
  const clinics = (db.prepare("SELECT COUNT(*) as cnt FROM clinics").get() as { cnt: number }).cnt;
  return ok({ status: "ok", clinics, engine: "next-app-router+node-sqlite", timestamp: new Date().toISOString() });
}
