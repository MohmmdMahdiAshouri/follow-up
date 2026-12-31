export type Locale = "fa" | "en";
export type CalendarSystem = "jalali" | "gregorian";
export type Direction = "rtl" | "ltr";

export type UserRoleKey =
  | "super_admin"
  | "clinic_owner"
  | "clinic_admin"
  | "doctor"
  | "receptionist"
  | "custom";

export type PermissionScope = "own" | "assigned" | "team" | "clinic_wide";

export type PermissionCategory =
  | "patients"
  | "appointments"
  | "services"
  | "service_records"
  | "follow_ups"
  | "automation"
  | "notifications"
  | "reports"
  | "staff"
  | "settings"
  | "integrations"
  | "subscription";

export type PermissionAction = "view" | "create" | "edit" | "delete" | "approve" | "assign" | "export" | "manage";

export interface PermissionGrant {
  category: PermissionCategory;
  action: PermissionAction;
  scope: PermissionScope;
  sensitive?: boolean;
}

export type ClinicType = "dental" | "beauty" | "medical" | "physiotherapy" | "other";
export type OrganizationStatus = "setup_incomplete" | "active" | "suspended";

export interface Clinic {
  id: string;
  name: string;
  nameEn: string;
  type: ClinicType;
  status: OrganizationStatus;
  phone: string;
  email: string;
  address: string;
  city: string;
  timeZone: string;
  defaultLocale: Locale;
  defaultCalendar: CalendarSystem;
  currency: "IRR" | "IRT" | "USD";
  logoUrl?: string | null;
  onboardingCompleted: boolean;
  onboardingStep: number;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  clinicId: string | null;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl?: string | null;
  roleKey: UserRoleKey;
  roleId: string;
  roleName: string;
  isActive: boolean;
  isVerified: boolean;
  isAlsoDoctor?: boolean;
  specialty?: string | null;
  preferredLocale: Locale;
  preferredCalendar: CalendarSystem;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface SessionUser extends User {
  clinic: Clinic | null;
  permissions: PermissionGrant[];
  subscriptionStatus: SubscriptionStatus | null;
  isReadOnlyMode: boolean;
}

export interface Role {
  id: string;
  clinicId: string | null;
  key: string;
  name: string;
  nameEn: string;
  description: string;
  isSystem: boolean;
  permissions: PermissionGrant[];
  userCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface StaffInvitation {
  id: string;
  clinicId: string;
  email: string;
  fullName: string;
  phone: string;
  roleId: string;
  roleName?: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  invitedById: string;
  invitedByName?: string;
  expiresAt: string;
  createdAt: string;
}

export interface UserPermissionOverride {
  id: string;
  userId: string;
  clinicId: string;
  category: PermissionCategory;
  action: PermissionAction;
  scope: PermissionScope;
  effect: "allow" | "deny";
  reason: string;
  createdById: string;
  createdAt: string;
}

/* --- Patients --- */
export type PatientStatus = "lead" | "active" | "follow_up_required" | "inactive" | "archived";
export type DataSource = "manual" | "quick_visit" | "excel_import" | "csv_import";

export interface Patient {
  id: string;
  clinicId: string;
  fullName: string;
  phone: string;
  nationalCode?: string | null;
  birthDate?: string | null;
  gender?: "female" | "male" | "other" | null;
  email?: string | null;
  address?: string | null;
  status: PatientStatus;
  leadSource: string;
  assignedStaffId?: string | null;
  assignedStaffName?: string | null;
  tags: string[];
  internalNotes?: string | null;
  lastVisitAt?: string | null;
  nextFollowUpAt?: string | null;
  dataSource: DataSource;
  importJobId?: string | null;
  importedAt?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PatientNote {
  id: string;
  clinicId: string;
  patientId: string;
  content: string;
  isPinned: boolean;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  clinicId: string;
  entityType: "patient" | "appointment" | "visit" | "service_record" | "follow_up" | "automation";
  entityId: string;
  patientId?: string | null;
  eventType: string;
  title: string;
  description: string;
  metadata?: Record<string, unknown>;
  actorId?: string | null;
  actorName: string;
  createdAt: string;
}

/* --- Services & Custom Fields --- */
export type CustomFieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "dropdown"
  | "multi_select"
  | "checkbox";

export interface ServiceCategory {
  id: string;
  clinicId: string;
  name: string;
  nameEn: string;
  description: string;
  sortOrder: number;
  serviceCount?: number;
  createdAt: string;
}

export interface Service {
  id: string;
  clinicId: string;
  categoryId: string;
  categoryName?: string;
  name: string;
  nameEn: string;
  description: string;
  defaultDurationMinutes: number;
  defaultPrice?: number | null;
  assignedSpecialistIds: string[];
  assignedSpecialistNames?: string[];
  requiresAppointment: boolean;
  requiresSpecialist: boolean;
  followUpEnabled: boolean;
  defaultFollowUpDays?: number | null;
  status: "active" | "inactive";
  customFieldCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceCustomField {
  id: string;
  clinicId: string;
  serviceId: string;
  label: string;
  key: string;
  type: CustomFieldType;
  required: boolean;
  options: string[];
  placeholder?: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

/* --- Appointments --- */
export type AppointmentStatus = "scheduled" | "confirmed" | "completed" | "cancelled" | "no_show";

export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  patientName?: string;
  patientPhone?: string;
  serviceIds: string[];
  serviceNames?: string[];
  specialistId?: string | null;
  specialistName?: string | null;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  room?: string | null;
  status: AppointmentStatus;
  notes?: string | null;
  dataSource: DataSource;
  importJobId?: string | null;
  importedAt?: string | null;
  hasConflict?: boolean;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* --- Visits & Service Records (Distinct from Appointments!) --- */
export type ServiceRecordStatus = "planned" | "in_progress" | "completed" | "cancelled";

export interface CustomFieldSnapshot {
  fieldId: string;
  key: string;
  label: string;
  type: CustomFieldType;
  value: string | number | boolean | string[];
}

export interface ServiceRecord {
  id: string;
  clinicId: string;
  visitId: string;
  patientId: string;
  patientName?: string;
  serviceId: string;
  serviceName?: string;
  providerId?: string | null;
  providerName?: string | null;
  relatedAppointmentId?: string | null;
  performedAt: string;
  status: ServiceRecordStatus;
  customFieldValues: CustomFieldSnapshot[];
  notes?: string | null;
  isClinicalApproved: boolean;
  dataSource: DataSource;
  createdById?: string | null;
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Visit {
  id: string;
  clinicId: string;
  patientId: string;
  patientName?: string;
  patientPhone?: string;
  relatedAppointmentId?: string | null;
  visitType: "quick" | "full";
  visitedAt: string;
  chiefComplaint?: string | null;
  summary?: string | null;
  status: "open" | "completed" | "cancelled";
  dataSource: DataSource;
  importJobId?: string | null;
  createdById?: string | null;
  createdByName?: string | null;
  records: ServiceRecord[];
  createdAt: string;
  updatedAt: string;
}

/* --- Follow-ups --- */
export type FollowUpStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type FollowUpPriority = "low" | "medium" | "high" | "urgent";
export type FollowUpOutcome =
  | "successfully_contacted"
  | "no_answer"
  | "callback_requested"
  | "appointment_booked"
  | "treatment_accepted"
  | "not_interested"
  | "not_applicable";

export type FollowUpCategory =
  | "lead_follow_up"
  | "appointment_reminder"
  | "no_show_recovery"
  | "unscheduled_treatment"
  | "post_service_follow_up"
  | "recall_recare"
  | "patient_reactivation";

export interface FollowUp {
  id: string;
  clinicId: string;
  patientId: string;
  patientName?: string;
  patientPhone?: string;
  title: string;
  description: string;
  category: FollowUpCategory;
  dueDate: string; // ISO date or datetime
  assignedToId?: string | null;
  assignedToName?: string | null;
  priority: FollowUpPriority;
  status: FollowUpStatus;
  outcome?: FollowUpOutcome | null;
  isOverdue: boolean;
  source: "manual" | "automation";
  automationRuleId?: string | null;
  relatedServiceId?: string | null;
  relatedServiceName?: string | null;
  relatedAppointmentId?: string | null;
  internalNotes?: string | null;
  completedAt?: string | null;
  createdById?: string | null;
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* --- Automation Engine --- */
export type AutomationTrigger =
  | "patient_created"
  | "service_completed"
  | "appointment_booked"
  | "appointment_cancelled"
  | "appointment_no_show"
  | "follow_up_completed"
  | "patient_inactive";

export type ConditionOperator =
  | "equals"
  | "not_equals"
  | "greater_than"
  | "less_than"
  | "contains"
  | "is_empty"
  | "is_not_empty";

export type ConditionField =
  | "patient_status"
  | "service_id"
  | "appointment_status"
  | "follow_up_status"
  | "assigned_staff_id"
  | "patient_tags"
  | "days_since_last_visit";

export interface AutomationCondition {
  id: string;
  field: ConditionField;
  operator: ConditionOperator;
  value: string;
}

export interface AutomationConditionGroup {
  logic: "AND" | "OR";
  conditions: AutomationCondition[];
}

export type DelayUnit = "immediately" | "minutes" | "hours" | "days" | "specific_datetime";

export interface AutomationDelayConfig {
  unit: DelayUnit;
  value: number;
  specificDateTime?: string | null;
  respectWorkingHours: boolean;
}

export type AutomationActionType =
  | "create_follow_up"
  | "send_sms"
  | "assign_staff"
  | "internal_notification"
  | "add_patient_tag"
  | "update_patient_status";

export interface AutomationAction {
  id: string;
  type: AutomationActionType;
  order: number;
  delayMinutes: number;
  targetTemplateId?: string | null;
  assigneeId?: string | null;
  title?: string | null;
  message?: string | null;
  followUpCategory?: FollowUpCategory | null;
  priority?: FollowUpPriority | null;
  tag?: string | null;
  patientStatus?: PatientStatus | null;
}

export type AutomationRuleStatus = "draft" | "active" | "paused" | "archived";

export interface AutomationRule {
  id: string;
  clinicId: string;
  name: string;
  description: string;
  trigger: AutomationTrigger;
  conditionGroup: AutomationConditionGroup;
  delayConfig: AutomationDelayConfig;
  actions: AutomationAction[];
  status: AutomationRuleStatus;
  executionCount: number;
  failureCount: number;
  lastRunAt?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationExecutionActionResult {
  actionId: string;
  type: AutomationActionType;
  status: "success" | "failed" | "scheduled" | "skipped";
  detail: string;
  executedAt: string;
}

export interface AutomationExecution {
  id: string;
  clinicId: string;
  ruleId: string;
  ruleName: string;
  patientId?: string | null;
  patientName?: string | null;
  trigger: AutomationTrigger;
  entityType: string;
  entityId: string;
  idempotencyKey: string;
  status: "completed" | "partial_failure" | "failed" | "scheduled";
  actionResults: AutomationExecutionActionResult[];
  failureReason?: string | null;
  nextScheduledAt?: string | null;
  retryCount: number;
  executedAt: string;
}

/* --- Communications & Notifications --- */
export type CommunicationChannel = "sms" | "internal_notification" | "phone_call";
export type SmsDeliveryStatus = "queued" | "sending" | "sent" | "delivered" | "failed" | "unknown";

export interface MessageTemplate {
  id: string;
  clinicId: string;
  name: string;
  category: FollowUpCategory | "general";
  channel: CommunicationChannel;
  body: string;
  variables: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SmsProviderConfig {
  id: string;
  clinicId: string;
  providerKey: "kavenegar" | "melipayamak" | "farazsms" | "ghasedak" | "sandbox";
  providerName: string;
  apiKeyPlaceholder: string; // Never real credentials!
  senderNumber: string;
  isConfigured: boolean;
  connectionStatus: "connected" | "disconnected" | "error";
  lastTestedAt?: string | null;
  updatedAt: string;
}

export interface CommunicationLog {
  id: string;
  clinicId: string;
  patientId: string;
  patientName?: string;
  channel: CommunicationChannel;
  direction: "outbound" | "inbound";
  content: string;
  deliveryStatus: SmsDeliveryStatus | "logged" | "read";
  contactOutcome?: FollowUpOutcome | null;
  relatedFollowUpId?: string | null;
  templateId?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  providerName?: string | null;
  failureReason?: string | null;
  createdAt: string;
}

export interface InternalNotification {
  id: string;
  clinicId: string;
  userId: string;
  type:
    | "follow_up_assigned"
    | "follow_up_overdue"
    | "patient_created"
    | "appointment_cancelled"
    | "appointment_no_show"
    | "automation_failed"
    | "import_completed"
    | "import_failed"
    | "subscription_notice";
  title: string;
  message: string;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

/* --- Data Import --- */
export type ImportEntityType = "patients" | "appointments" | "service_records";
export type DuplicateStrategy = "skip" | "update" | "manual_review";

export interface ImportMapping {
  id: string;
  clinicId: string;
  name: string;
  entityType: ImportEntityType;
  columnMap: Record<string, string>; // sourceHeader -> targetField
  createdAt: string;
}

export interface ImportErrorRow {
  rowNumber: number;
  field: string;
  message: string;
  rawValue: string;
}

export interface ImportJob {
  id: string;
  clinicId: string;
  entityType: ImportEntityType;
  fileName: string;
  sourceLabel: string;
  duplicateStrategy: DuplicateStrategy;
  status: "completed" | "completed_with_errors" | "failed";
  totalRows: number;
  validRows: number;
  importedRows: number;
  updatedRows: number;
  skippedDuplicates: number;
  invalidRows: number;
  errors: ImportErrorRow[];
  createdById: string;
  createdByName?: string;
  createdAt: string;
}

/* --- Subscriptions, Plans & Billing --- */
export type SubscriptionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "grace_period"
  | "expired"
  | "cancelled"
  | "suspended";

export interface PlanLimits {
  staffMembers: number;
  activePatients: number;
  monthlySms: number;
  automationRules: number;
  monthlyAutomationRuns: number;
  customFields: number;
  storageMb: number;
}

export interface Plan {
  id: string;
  key: "starter" | "growth" | "professional" | string;
  name: string;
  nameEn: string;
  description: string;
  monthlyPriceToman: number; // Sample demo price
  yearlyPriceToman: number;
  trialDays: number;
  isActive: boolean;
  isPopular?: boolean;
  features: string[];
  limits: PlanLimits;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionUsage {
  staffMembers: number;
  activePatients: number;
  monthlySms: number;
  automationRules: number;
  monthlyAutomationRuns: number;
  customFields: number;
  storageMb: number;
}

export interface Subscription {
  id: string;
  clinicId: string;
  clinicName?: string;
  planId: string;
  planName?: string;
  billingPeriod: "monthly" | "yearly";
  status: SubscriptionStatus;
  startsAt: string;
  expiresAt: string;
  renewsAt?: string | null;
  gracePeriodDays: number;
  graceEndsAt?: string | null;
  isSampleData: boolean;
  limits?: PlanLimits;
  usage?: SubscriptionUsage;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  clinicId: string;
  clinicName?: string;
  subscriptionId: string;
  planId: string;
  planName?: string;
  amountToman: number;
  method: "online_simulated" | "manual_bank_transfer";
  status: "pending_review" | "approved" | "rejected" | "simulated_completed";
  referenceCode: string;
  receiptNote?: string | null;
  reviewedById?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  createdAt: string;
}

export interface Invoice {
  id: string;
  clinicId: string;
  invoiceNumber: string;
  paymentId?: string | null;
  planName: string;
  billingPeriod: "monthly" | "yearly";
  amountToman: number;
  status: "paid_sample" | "pending" | "cancelled";
  issuedAt: string;
  dueAt: string;
}

/* --- Settings & Audit --- */
export interface DayWorkingInterval {
  start: string;
  end: string;
}

export interface WorkingHoursDay {
  dayOfWeek: number; // 0=Sat (Iranian week) ... 6=Fri
  label: string;
  labelEn: string;
  isOpen: boolean;
  intervals: DayWorkingInterval[];
}

export interface SpecialDateEntry {
  date: string;
  title: string;
  isClosed: boolean;
  intervals?: DayWorkingInterval[];
}

export interface ClinicSettings {
  clinicId: string;
  workingHours: WorkingHoursDay[];
  specialDates: SpecialDateEntry[];
  followUpDefaults: {
    defaultDueDays: number;
    autoCreatePostService: boolean;
    overdueReminderHours: number;
    workingHoursOnly: boolean;
  };
  automationDefaults: {
    maxRetries: number;
    pauseOnConsecutiveFailures: number;
    respectQuietHours: boolean;
    quietStart: string;
    quietEnd: string;
  };
  notificationPreferences: {
    followUpAssigned: boolean;
    followUpOverdue: boolean;
    patientCreated: boolean;
    appointmentCancelled: boolean;
    appointmentNoShow: boolean;
    automationFailed: boolean;
    importCompleted: boolean;
  };
  dataSettings: {
    duplicateCheckByPhone: boolean;
    autoArchiveInactiveDays: number;
    exportIncludeImportedLabel: boolean;
  };
  securitySettings: {
    sessionTimeoutMinutes: number;
    requireStrongPassword: boolean;
    auditRetentionDays: number;
  };
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  clinicId: string | null;
  userId?: string | null;
  userName: string;
  userRole: string;
  action: string;
  category: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  severity: "info" | "warning" | "sensitive";
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  defaultTrialDays: number;
  defaultGracePeriodDays: number;
  maintenanceMode: boolean;
  allowSelfRegistration: boolean;
  supportEmail: string;
  supportPhone: string;
  smsSandboxMode: boolean;
  updatedAt: string;
}

export interface OnboardingState {
  clinicId: string;
  currentStep: number;
  completedSteps: number[];
  skippedSteps: number[];
  updatedAt: string;
}

/* --- Dashboard --- */
export interface DashboardKpi {
  key: string;
  label: string;
  labelEn: string;
  value: number;
  format: "number" | "percent" | "currency_toman";
  hint: string;
  href: string;
  tone?: "default" | "success" | "warning" | "destructive" | "info";
  deltaPercent?: number | null;
  isEstimate?: boolean;
}

export interface DashboardPayload {
  roleKey: UserRoleKey;
  lastUpdatedAt: string;
  dataSources: string[];
  setupChecklist: { key: string; label: string; done: boolean; href: string }[];
  kpis: DashboardKpi[];
  trendSeries: {
    date: string;
    newPatients: number;
    completedFollowUps: number;
    appointments: number;
    reactivated: number;
  }[];
  followUpBreakdown: { status: string; label: string; count: number; fill: string }[];
  staffWorkload: { staffId: string; name: string; pending: number; overdue: number; completed: number; contactSuccessRate: number }[];
  todayAppointments: Appointment[];
  urgentFollowUps: FollowUp[];
  recentAutomationFailures: AutomationExecution[];
  recentImports: ImportJob[];
  recentPatients: Patient[];
}
