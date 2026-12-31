import type {
  PermissionAction,
  PermissionCategory,
  PermissionGrant,
  PermissionScope,
  UserRoleKey,
} from "@/types/domain";

export const ALL_PERMISSION_CATEGORIES: PermissionCategory[] = [
  "patients",
  "appointments",
  "services",
  "service_records",
  "follow_ups",
  "automation",
  "notifications",
  "reports",
  "staff",
  "settings",
  "integrations",
  "subscription",
];

export const ALL_PERMISSION_ACTIONS: PermissionAction[] = [
  "view",
  "create",
  "edit",
  "delete",
  "approve",
  "assign",
  "export",
  "manage",
];

export const ALL_PERMISSION_SCOPES: PermissionScope[] = ["own", "assigned", "team", "clinic_wide"];

export const SENSITIVE_PERMISSIONS = new Set([
  "patients:delete",
  "patients:export",
  "service_records:approve",
  "staff:manage",
  "settings:manage",
  "subscription:manage",
  "integrations:manage",
]);

export function isSensitivePermission(category: PermissionCategory, action: PermissionAction): boolean {
  return SENSITIVE_PERMISSIONS.has(`${category}:${action}`);
}

export function hasPermission(
  permissions: PermissionGrant[] | undefined | null,
  roleKey: UserRoleKey | undefined | null,
  category: PermissionCategory,
  action: PermissionAction,
): boolean {
  if (!roleKey) return false;
  if (roleKey === "super_admin" || roleKey === "clinic_owner") return true;
  if (!permissions || permissions.length === 0) return false;
  return permissions.some(
    (p) =>
      p.category === category &&
      (p.action === action || p.action === "manage"),
  );
}

export function getPermissionScope(
  permissions: PermissionGrant[] | undefined | null,
  roleKey: UserRoleKey | undefined | null,
  category: PermissionCategory,
  action: PermissionAction,
): PermissionScope | null {
  if (roleKey === "super_admin" || roleKey === "clinic_owner") return "clinic_wide";
  const match = permissions?.find(
    (p) => p.category === category && (p.action === action || p.action === "manage"),
  );
  return match?.scope ?? null;
}

export function buildFullClinicPermissions(): PermissionGrant[] {
  const grants: PermissionGrant[] = [];
  for (const category of ALL_PERMISSION_CATEGORIES) {
    for (const action of ALL_PERMISSION_ACTIONS) {
      grants.push({
        category,
        action,
        scope: "clinic_wide",
        sensitive: isSensitivePermission(category, action),
      });
    }
  }
  return grants;
}
