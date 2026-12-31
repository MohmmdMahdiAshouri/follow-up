import { getDb } from "@/db/connection";
import { newId } from "@/server/api-helpers";
import type { ActivityEvent, InternalNotification, SessionUser } from "@/types/domain";

export function logAudit(params: {
  clinicId: string | null;
  user?: SessionUser | null;
  action: string;
  category: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  severity?: "info" | "warning" | "sensitive";
}) {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_logs (id, clinic_id, user_id, user_name, user_role, action, category, entity_type, entity_id, summary, severity, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    newId("aud"),
    params.clinicId,
    params.user?.id ?? null,
    params.user?.fullName ?? "سیستم",
    params.user?.roleKey ?? "system",
    params.action,
    params.category,
    params.entityType,
    params.entityId ?? null,
    params.summary,
    params.severity ?? "info",
    new Date().toISOString(),
  );
}

export function logActivity(params: {
  clinicId: string;
  entityType: ActivityEvent["entityType"];
  entityId: string;
  patientId?: string | null;
  eventType: string;
  title: string;
  description: string;
  metadata?: Record<string, unknown>;
  actorId?: string | null;
  actorName: string;
}) {
  const db = getDb();
  db.prepare(`
    INSERT INTO activities (id, clinic_id, entity_type, entity_id, patient_id, event_type, title, description, metadata_json, actor_id, actor_name, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    newId("act"),
    params.clinicId,
    params.entityType,
    params.entityId,
    params.patientId ?? null,
    params.eventType,
    params.title,
    params.description,
    params.metadata ? JSON.stringify(params.metadata) : null,
    params.actorId ?? null,
    params.actorName,
    new Date().toISOString(),
  );
}

export function pushNotification(params: {
  clinicId: string;
  userId: string;
  type: InternalNotification["type"];
  title: string;
  message: string;
  linkUrl?: string | null;
}) {
  const db = getDb();
  db.prepare(`
    INSERT INTO notifications (id, clinic_id, user_id, type, title, message, link_url, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    newId("notif"),
    params.clinicId,
    params.userId,
    params.type,
    params.title,
    params.message,
    params.linkUrl ?? null,
    new Date().toISOString(),
  );
}
