import { safeJsonParse } from "@/db/connection";
import type {
  ActivityEvent,
  Appointment,
  AuditLog,
  AutomationExecution,
  AutomationRule,
  CommunicationLog,
  CustomFieldSnapshot,
  FollowUp,
  ImportJob,
  InternalNotification,
  Invoice,
  MessageTemplate,
  Patient,
  Payment,
  Plan,
  Role,
  Service,
  ServiceCategory,
  ServiceCustomField,
  ServiceRecord,
  SmsProviderConfig,
  Subscription,
  Visit,
} from "@/types/domain";

export function mapPatient(row: Record<string, unknown>): Patient {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    nationalCode: row.national_code ? String(row.national_code) : null,
    birthDate: row.birth_date ? String(row.birth_date) : null,
    gender: (row.gender as Patient["gender"]) ?? null,
    email: row.email ? String(row.email) : null,
    address: row.address ? String(row.address) : null,
    status: String(row.status) as Patient["status"],
    leadSource: String(row.lead_source ?? ""),
    assignedStaffId: row.assigned_staff_id ? String(row.assigned_staff_id) : null,
    assignedStaffName: row.assigned_staff_name ? String(row.assigned_staff_name) : null,
    tags: safeJsonParse<string[]>(String(row.tags_json ?? "[]"), []),
    internalNotes: row.internal_notes ? String(row.internal_notes) : null,
    lastVisitAt: row.last_visit_at ? String(row.last_visit_at) : null,
    nextFollowUpAt: row.next_follow_up_at ? String(row.next_follow_up_at) : null,
    dataSource: String(row.data_source ?? "manual") as Patient["dataSource"],
    importJobId: row.import_job_id ? String(row.import_job_id) : null,
    importedAt: row.imported_at ? String(row.imported_at) : null,
    createdById: row.created_by_id ? String(row.created_by_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapServiceCategory(row: Record<string, unknown>): ServiceCategory {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    name: String(row.name),
    nameEn: String(row.name_en ?? ""),
    description: String(row.description ?? ""),
    sortOrder: Number(row.sort_order ?? 0),
    serviceCount: row.service_count !== undefined ? Number(row.service_count) : undefined,
    createdAt: String(row.created_at),
  };
}

export function mapService(row: Record<string, unknown>): Service {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    categoryId: String(row.category_id),
    categoryName: row.category_name ? String(row.category_name) : undefined,
    name: String(row.name),
    nameEn: String(row.name_en ?? ""),
    description: String(row.description ?? ""),
    defaultDurationMinutes: Number(row.default_duration_minutes ?? 30),
    defaultPrice: row.default_price !== null && row.default_price !== undefined ? Number(row.default_price) : null,
    assignedSpecialistIds: safeJsonParse<string[]>(String(row.assigned_specialist_ids_json ?? "[]"), []),
    requiresAppointment: Number(row.requires_appointment) === 1,
    requiresSpecialist: Number(row.requires_specialist) === 1,
    followUpEnabled: Number(row.follow_up_enabled) === 1,
    defaultFollowUpDays: row.default_follow_up_days !== null && row.default_follow_up_days !== undefined ? Number(row.default_follow_up_days) : null,
    status: String(row.status) as Service["status"],
    customFieldCount: row.custom_field_count !== undefined ? Number(row.custom_field_count) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapCustomField(row: Record<string, unknown>): ServiceCustomField {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    serviceId: String(row.service_id),
    label: String(row.label),
    key: String(row.key),
    type: String(row.type) as ServiceCustomField["type"],
    required: Number(row.required) === 1,
    options: safeJsonParse<string[]>(String(row.options_json ?? "[]"), []),
    placeholder: row.placeholder ? String(row.placeholder) : null,
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
  };
}

export function mapAppointment(row: Record<string, unknown>): Appointment {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    patientId: String(row.patient_id),
    patientName: row.patient_name ? String(row.patient_name) : undefined,
    patientPhone: row.patient_phone ? String(row.patient_phone) : undefined,
    serviceIds: safeJsonParse<string[]>(String(row.service_ids_json ?? "[]"), []),
    specialistId: row.specialist_id ? String(row.specialist_id) : null,
    specialistName: row.specialist_name ? String(row.specialist_name) : null,
    date: String(row.date),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    durationMinutes: Number(row.duration_minutes ?? 30),
    room: row.room ? String(row.room) : null,
    status: String(row.status) as Appointment["status"],
    notes: row.notes ? String(row.notes) : null,
    dataSource: String(row.data_source ?? "manual") as Appointment["dataSource"],
    importJobId: row.import_job_id ? String(row.import_job_id) : null,
    importedAt: row.imported_at ? String(row.imported_at) : null,
    createdById: row.created_by_id ? String(row.created_by_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapServiceRecord(row: Record<string, unknown>): ServiceRecord {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    visitId: String(row.visit_id),
    patientId: String(row.patient_id),
    patientName: row.patient_name ? String(row.patient_name) : undefined,
    serviceId: String(row.service_id),
    serviceName: row.service_name ? String(row.service_name) : undefined,
    providerId: row.provider_id ? String(row.provider_id) : null,
    providerName: row.provider_name ? String(row.provider_name) : null,
    relatedAppointmentId: row.related_appointment_id ? String(row.related_appointment_id) : null,
    performedAt: String(row.performed_at),
    status: String(row.status) as ServiceRecord["status"],
    customFieldValues: safeJsonParse<CustomFieldSnapshot[]>(String(row.custom_field_values_json ?? "[]"), []),
    notes: row.notes ? String(row.notes) : null,
    isClinicalApproved: Number(row.is_clinical_approved) === 1,
    dataSource: String(row.data_source ?? "manual") as ServiceRecord["dataSource"],
    createdById: row.created_by_id ? String(row.created_by_id) : null,
    createdByName: row.created_by_name ? String(row.created_by_name) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapVisit(row: Record<string, unknown>, records: ServiceRecord[] = []): Visit {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    patientId: String(row.patient_id),
    patientName: row.patient_name ? String(row.patient_name) : undefined,
    patientPhone: row.patient_phone ? String(row.patient_phone) : undefined,
    relatedAppointmentId: row.related_appointment_id ? String(row.related_appointment_id) : null,
    visitType: String(row.visit_type ?? "quick") as Visit["visitType"],
    visitedAt: String(row.visited_at),
    chiefComplaint: row.chief_complaint ? String(row.chief_complaint) : null,
    summary: row.summary ? String(row.summary) : null,
    status: String(row.status ?? "open") as Visit["status"],
    dataSource: String(row.data_source ?? "manual") as Visit["dataSource"],
    importJobId: row.import_job_id ? String(row.import_job_id) : null,
    createdById: row.created_by_id ? String(row.created_by_id) : null,
    createdByName: row.created_by_name ? String(row.created_by_name) : null,
    records,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapFollowUp(row: Record<string, unknown>): FollowUp {
  const status = String(row.status) as FollowUp["status"];
  const dueDate = String(row.due_date);
  const isOpen = status === "pending" || status === "in_progress";
  const isOverdue = isOpen && new Date(dueDate).getTime() < Date.now();
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    patientId: String(row.patient_id),
    patientName: row.patient_name ? String(row.patient_name) : undefined,
    patientPhone: row.patient_phone ? String(row.patient_phone) : undefined,
    title: String(row.title),
    description: String(row.description ?? ""),
    category: String(row.category) as FollowUp["category"],
    dueDate,
    assignedToId: row.assigned_to_id ? String(row.assigned_to_id) : null,
    assignedToName: row.assigned_to_name ? String(row.assigned_to_name) : null,
    priority: String(row.priority ?? "medium") as FollowUp["priority"],
    status,
    outcome: (row.outcome as FollowUp["outcome"]) ?? null,
    isOverdue,
    source: String(row.source ?? "manual") as FollowUp["source"],
    automationRuleId: row.automation_rule_id ? String(row.automation_rule_id) : null,
    relatedServiceId: row.related_service_id ? String(row.related_service_id) : null,
    relatedServiceName: row.related_service_name ? String(row.related_service_name) : null,
    relatedAppointmentId: row.related_appointment_id ? String(row.related_appointment_id) : null,
    internalNotes: row.internal_notes ? String(row.internal_notes) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    createdById: row.created_by_id ? String(row.created_by_id) : null,
    createdByName: row.created_by_name ? String(row.created_by_name) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapActivity(row: Record<string, unknown>): ActivityEvent {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    entityType: String(row.entity_type) as ActivityEvent["entityType"],
    entityId: String(row.entity_id),
    patientId: row.patient_id ? String(row.patient_id) : null,
    eventType: String(row.event_type),
    title: String(row.title),
    description: String(row.description ?? ""),
    metadata: safeJsonParse<Record<string, unknown>>(row.metadata_json ? String(row.metadata_json) : null, {}),
    actorId: row.actor_id ? String(row.actor_id) : null,
    actorName: String(row.actor_name ?? "سیستم"),
    createdAt: String(row.created_at),
  };
}

export function mapAutomationRule(row: Record<string, unknown>): AutomationRule {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    name: String(row.name),
    description: String(row.description ?? ""),
    trigger: String(row.trigger_event) as AutomationRule["trigger"],
    conditionGroup: safeJsonParse(String(row.condition_group_json), { logic: "AND", conditions: [] }),
    delayConfig: safeJsonParse(String(row.delay_config_json), { unit: "immediately", value: 0, respectWorkingHours: true }),
    actions: safeJsonParse(String(row.actions_json), []),
    status: String(row.status) as AutomationRule["status"],
    executionCount: Number(row.execution_count ?? 0),
    failureCount: Number(row.failure_count ?? 0),
    lastRunAt: row.last_run_at ? String(row.last_run_at) : null,
    createdById: row.created_by_id ? String(row.created_by_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapAutomationExecution(row: Record<string, unknown>): AutomationExecution {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    ruleId: String(row.rule_id),
    ruleName: String(row.rule_name),
    patientId: row.patient_id ? String(row.patient_id) : null,
    patientName: row.patient_name ? String(row.patient_name) : null,
    trigger: String(row.trigger_event) as AutomationExecution["trigger"],
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    idempotencyKey: String(row.idempotency_key),
    status: String(row.status) as AutomationExecution["status"],
    actionResults: safeJsonParse(String(row.action_results_json ?? "[]"), []),
    failureReason: row.failure_reason ? String(row.failure_reason) : null,
    nextScheduledAt: row.next_scheduled_at ? String(row.next_scheduled_at) : null,
    retryCount: Number(row.retry_count ?? 0),
    executedAt: String(row.executed_at),
  };
}

export function mapTemplate(row: Record<string, unknown>): MessageTemplate {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    name: String(row.name),
    category: String(row.category) as MessageTemplate["category"],
    channel: String(row.channel) as MessageTemplate["channel"],
    body: String(row.body),
    variables: safeJsonParse<string[]>(String(row.variables_json ?? "[]"), []),
    isActive: Number(row.is_active) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapSmsProvider(row: Record<string, unknown>): SmsProviderConfig {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    providerKey: String(row.provider_key) as SmsProviderConfig["providerKey"],
    providerName: String(row.provider_name),
    apiKeyPlaceholder: String(row.api_key_placeholder ?? ""),
    senderNumber: String(row.sender_number ?? ""),
    isConfigured: Number(row.is_configured) === 1,
    connectionStatus: String(row.connection_status) as SmsProviderConfig["connectionStatus"],
    lastTestedAt: row.last_tested_at ? String(row.last_tested_at) : null,
    updatedAt: String(row.updated_at),
  };
}

export function mapCommunication(row: Record<string, unknown>): CommunicationLog {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    patientId: String(row.patient_id),
    patientName: row.patient_name ? String(row.patient_name) : undefined,
    channel: String(row.channel) as CommunicationLog["channel"],
    direction: String(row.direction) as CommunicationLog["direction"],
    content: String(row.content),
    deliveryStatus: String(row.delivery_status) as CommunicationLog["deliveryStatus"],
    contactOutcome: (row.contact_outcome as CommunicationLog["contactOutcome"]) ?? null,
    relatedFollowUpId: row.related_follow_up_id ? String(row.related_follow_up_id) : null,
    templateId: row.template_id ? String(row.template_id) : null,
    employeeId: row.employee_id ? String(row.employee_id) : null,
    employeeName: row.employee_name ? String(row.employee_name) : null,
    providerName: row.provider_name ? String(row.provider_name) : null,
    failureReason: row.failure_reason ? String(row.failure_reason) : null,
    createdAt: String(row.created_at),
  };
}

export function mapNotification(row: Record<string, unknown>): InternalNotification {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    userId: String(row.user_id),
    type: String(row.type) as InternalNotification["type"],
    title: String(row.title),
    message: String(row.message),
    linkUrl: row.link_url ? String(row.link_url) : null,
    isRead: Number(row.is_read) === 1,
    createdAt: String(row.created_at),
  };
}

export function mapImportJob(row: Record<string, unknown>): ImportJob {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    entityType: String(row.entity_type) as ImportJob["entityType"],
    fileName: String(row.file_name),
    sourceLabel: String(row.source_label),
    duplicateStrategy: String(row.duplicate_strategy) as ImportJob["duplicateStrategy"],
    status: String(row.status) as ImportJob["status"],
    totalRows: Number(row.total_rows ?? 0),
    validRows: Number(row.valid_rows ?? 0),
    importedRows: Number(row.imported_rows ?? 0),
    updatedRows: Number(row.updated_rows ?? 0),
    skippedDuplicates: Number(row.skipped_duplicates ?? 0),
    invalidRows: Number(row.invalid_rows ?? 0),
    errors: safeJsonParse(String(row.errors_json ?? "[]"), []),
    createdById: String(row.created_by_id),
    createdByName: row.created_by_name ? String(row.created_by_name) : undefined,
    createdAt: String(row.created_at),
  };
}

export function mapRole(row: Record<string, unknown>): Role {
  return {
    id: String(row.id),
    clinicId: row.clinic_id ? String(row.clinic_id) : null,
    key: String(row.key),
    name: String(row.name),
    nameEn: String(row.name_en ?? ""),
    description: String(row.description ?? ""),
    isSystem: Number(row.is_system) === 1,
    permissions: safeJsonParse(String(row.permissions_json ?? "[]"), []),
    userCount: row.user_count !== undefined ? Number(row.user_count) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapPlan(row: Record<string, unknown>): Plan {
  return {
    id: String(row.id),
    key: String(row.key),
    name: String(row.name),
    nameEn: String(row.name_en ?? ""),
    description: String(row.description ?? ""),
    monthlyPriceToman: Number(row.monthly_price_toman),
    yearlyPriceToman: Number(row.yearly_price_toman),
    trialDays: Number(row.trial_days ?? 14),
    isActive: Number(row.is_active) === 1,
    isPopular: Number(row.is_popular) === 1,
    features: safeJsonParse<string[]>(String(row.features_json ?? "[]"), []),
    limits: safeJsonParse(String(row.limits_json), {
      staffMembers: 5,
      activePatients: 1000,
      monthlySms: 500,
      automationRules: 5,
      monthlyAutomationRuns: 1000,
      customFields: 10,
      storageMb: 1024,
    }),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapSubscription(row: Record<string, unknown>): Subscription {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    clinicName: row.clinic_name ? String(row.clinic_name) : undefined,
    planId: String(row.plan_id),
    planName: row.plan_name ? String(row.plan_name) : undefined,
    billingPeriod: String(row.billing_period) as Subscription["billingPeriod"],
    status: String(row.status) as Subscription["status"],
    startsAt: String(row.starts_at),
    expiresAt: String(row.expires_at),
    renewsAt: row.renews_at ? String(row.renews_at) : null,
    gracePeriodDays: Number(row.grace_period_days ?? 7),
    graceEndsAt: row.grace_ends_at ? String(row.grace_ends_at) : null,
    isSampleData: Number(row.is_sample_data) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapPayment(row: Record<string, unknown>): Payment {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    clinicName: row.clinic_name ? String(row.clinic_name) : undefined,
    subscriptionId: String(row.subscription_id),
    planId: String(row.plan_id),
    planName: row.plan_name ? String(row.plan_name) : undefined,
    amountToman: Number(row.amount_toman),
    method: String(row.method) as Payment["method"],
    status: String(row.status) as Payment["status"],
    referenceCode: String(row.reference_code),
    receiptNote: row.receipt_note ? String(row.receipt_note) : null,
    reviewedById: row.reviewed_by_id ? String(row.reviewed_by_id) : null,
    reviewedByName: row.reviewed_by_name ? String(row.reviewed_by_name) : null,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    reviewNote: row.review_note ? String(row.review_note) : null,
    createdAt: String(row.created_at),
  };
}

export function mapInvoice(row: Record<string, unknown>): Invoice {
  return {
    id: String(row.id),
    clinicId: String(row.clinic_id),
    invoiceNumber: String(row.invoice_number),
    paymentId: row.payment_id ? String(row.payment_id) : null,
    planName: String(row.plan_name),
    billingPeriod: String(row.billing_period) as Invoice["billingPeriod"],
    amountToman: Number(row.amount_toman),
    status: String(row.status) as Invoice["status"],
    issuedAt: String(row.issued_at),
    dueAt: String(row.due_at),
  };
}

export function mapAuditLog(row: Record<string, unknown>): AuditLog {
  return {
    id: String(row.id),
    clinicId: row.clinic_id ? String(row.clinic_id) : null,
    userId: row.user_id ? String(row.user_id) : null,
    userName: String(row.user_name),
    userRole: String(row.user_role),
    action: String(row.action),
    category: String(row.category),
    entityType: String(row.entity_type),
    entityId: row.entity_id ? String(row.entity_id) : null,
    summary: String(row.summary),
    severity: String(row.severity ?? "info") as AuditLog["severity"],
    createdAt: String(row.created_at),
  };
}
