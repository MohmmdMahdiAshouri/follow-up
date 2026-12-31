import type { DatabaseSync } from "node:sqlite";

export function ensureSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clinics (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_en TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'dental',
      status TEXT NOT NULL DEFAULT 'active',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      time_zone TEXT NOT NULL DEFAULT 'Asia/Tehran',
      default_locale TEXT NOT NULL DEFAULT 'fa',
      default_calendar TEXT NOT NULL DEFAULT 'jalali',
      currency TEXT NOT NULL DEFAULT 'IRT',
      logo_url TEXT,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      onboarding_step INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      clinic_id TEXT REFERENCES clinics(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      name TEXT NOT NULL,
      name_en TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      is_system INTEGER NOT NULL DEFAULT 0,
      permissions_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      clinic_id TEXT REFERENCES clinics(id) ON DELETE CASCADE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      avatar_url TEXT,
      role_key TEXT NOT NULL,
      role_id TEXT NOT NULL REFERENCES roles(id),
      is_active INTEGER NOT NULL DEFAULT 1,
      is_verified INTEGER NOT NULL DEFAULT 1,
      is_also_doctor INTEGER NOT NULL DEFAULT 0,
      specialty TEXT,
      preferred_locale TEXT NOT NULL DEFAULT 'fa',
      preferred_calendar TEXT NOT NULL DEFAULT 'jalali',
      last_login_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verification_codes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      purpose TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_permission_overrides (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      action TEXT NOT NULL,
      scope TEXT NOT NULL,
      effect TEXT NOT NULL DEFAULT 'allow',
      reason TEXT NOT NULL DEFAULT '',
      created_by_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_invitations (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      role_id TEXT NOT NULL REFERENCES roles(id),
      status TEXT NOT NULL DEFAULT 'pending',
      invited_by_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      national_code TEXT,
      birth_date TEXT,
      gender TEXT,
      email TEXT,
      address TEXT,
      status TEXT NOT NULL DEFAULT 'lead',
      lead_source TEXT NOT NULL DEFAULT 'مراجعه حضوری',
      assigned_staff_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      internal_notes TEXT,
      last_visit_at TEXT,
      next_follow_up_at TEXT,
      data_source TEXT NOT NULL DEFAULT 'manual',
      import_job_id TEXT,
      imported_at TEXT,
      created_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_patients_clinic_phone ON patients(clinic_id, phone);
    CREATE INDEX IF NOT EXISTS idx_patients_clinic_status ON patients(clinic_id, status);

    CREATE TABLE IF NOT EXISTS patient_notes (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_by_id TEXT NOT NULL,
      created_by_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_categories (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      name_en TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES service_categories(id),
      name TEXT NOT NULL,
      name_en TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      default_duration_minutes INTEGER NOT NULL DEFAULT 30,
      default_price INTEGER,
      assigned_specialist_ids_json TEXT NOT NULL DEFAULT '[]',
      requires_appointment INTEGER NOT NULL DEFAULT 1,
      requires_specialist INTEGER NOT NULL DEFAULT 1,
      follow_up_enabled INTEGER NOT NULL DEFAULT 1,
      default_follow_up_days INTEGER,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_custom_fields (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      service_id TEXT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      key TEXT NOT NULL,
      type TEXT NOT NULL,
      required INTEGER NOT NULL DEFAULT 0,
      options_json TEXT NOT NULL DEFAULT '[]',
      placeholder TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      service_ids_json TEXT NOT NULL DEFAULT '[]',
      specialist_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 30,
      room TEXT,
      status TEXT NOT NULL DEFAULT 'scheduled',
      notes TEXT,
      data_source TEXT NOT NULL DEFAULT 'manual',
      import_job_id TEXT,
      imported_at TEXT,
      created_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_appointments_clinic_date ON appointments(clinic_id, date);

    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      related_appointment_id TEXT REFERENCES appointments(id) ON DELETE SET NULL,
      visit_type TEXT NOT NULL DEFAULT 'quick',
      visited_at TEXT NOT NULL,
      chief_complaint TEXT,
      summary TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      data_source TEXT NOT NULL DEFAULT 'manual',
      import_job_id TEXT,
      created_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_records (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      visit_id TEXT NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      service_id TEXT NOT NULL REFERENCES services(id),
      provider_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      related_appointment_id TEXT REFERENCES appointments(id) ON DELETE SET NULL,
      performed_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'planned',
      custom_field_values_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT,
      is_clinical_approved INTEGER NOT NULL DEFAULT 0,
      data_source TEXT NOT NULL DEFAULT 'manual',
      created_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_service_records_clinic_patient ON service_records(clinic_id, patient_id);

    CREATE TABLE IF NOT EXISTS follow_ups (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      due_date TEXT NOT NULL,
      assigned_to_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      priority TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'pending',
      outcome TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      automation_rule_id TEXT,
      related_service_id TEXT,
      related_appointment_id TEXT,
      internal_notes TEXT,
      completed_at TEXT,
      created_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_follow_ups_clinic_status ON follow_ups(clinic_id, status);

    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      patient_id TEXT,
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      metadata_json TEXT,
      actor_id TEXT,
      actor_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_activities_clinic_patient ON activities(clinic_id, patient_id);

    CREATE TABLE IF NOT EXISTS automation_rules (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      trigger_event TEXT NOT NULL,
      condition_group_json TEXT NOT NULL,
      delay_config_json TEXT NOT NULL,
      actions_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      execution_count INTEGER NOT NULL DEFAULT 0,
      failure_count INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT,
      created_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS automation_executions (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      rule_id TEXT NOT NULL REFERENCES automation_rules(id) ON DELETE CASCADE,
      rule_name TEXT NOT NULL,
      patient_id TEXT,
      trigger_event TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      idempotency_key TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL,
      action_results_json TEXT NOT NULL DEFAULT '[]',
      failure_reason TEXT,
      next_scheduled_at TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      executed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS message_templates (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'sms',
      body TEXT NOT NULL,
      variables_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sms_providers (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL UNIQUE REFERENCES clinics(id) ON DELETE CASCADE,
      provider_key TEXT NOT NULL DEFAULT 'sandbox',
      provider_name TEXT NOT NULL DEFAULT 'شبیه‌ساز داخلی (Sandbox)',
      api_key_placeholder TEXT NOT NULL DEFAULT '',
      sender_number TEXT NOT NULL DEFAULT '',
      is_configured INTEGER NOT NULL DEFAULT 0,
      connection_status TEXT NOT NULL DEFAULT 'disconnected',
      last_tested_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS communications (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      channel TEXT NOT NULL,
      direction TEXT NOT NULL DEFAULT 'outbound',
      content TEXT NOT NULL,
      delivery_status TEXT NOT NULL,
      contact_outcome TEXT,
      related_follow_up_id TEXT,
      template_id TEXT,
      employee_id TEXT,
      provider_name TEXT,
      failure_reason TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_url TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS import_mappings (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      column_map_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS import_jobs (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      entity_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      source_label TEXT NOT NULL,
      duplicate_strategy TEXT NOT NULL,
      status TEXT NOT NULL,
      total_rows INTEGER NOT NULL,
      valid_rows INTEGER NOT NULL,
      imported_rows INTEGER NOT NULL,
      updated_rows INTEGER NOT NULL,
      skipped_duplicates INTEGER NOT NULL,
      invalid_rows INTEGER NOT NULL,
      errors_json TEXT NOT NULL DEFAULT '[]',
      created_by_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      name_en TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      monthly_price_toman INTEGER NOT NULL,
      yearly_price_toman INTEGER NOT NULL,
      trial_days INTEGER NOT NULL DEFAULT 14,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_popular INTEGER NOT NULL DEFAULT 0,
      features_json TEXT NOT NULL DEFAULT '[]',
      limits_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL UNIQUE REFERENCES clinics(id) ON DELETE CASCADE,
      plan_id TEXT NOT NULL REFERENCES plans(id),
      billing_period TEXT NOT NULL DEFAULT 'monthly',
      status TEXT NOT NULL DEFAULT 'trial',
      starts_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      renews_at TEXT,
      grace_period_days INTEGER NOT NULL DEFAULT 7,
      grace_ends_at TEXT,
      is_sample_data INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
      plan_id TEXT NOT NULL REFERENCES plans(id),
      amount_toman INTEGER NOT NULL,
      method TEXT NOT NULL,
      status TEXT NOT NULL,
      reference_code TEXT NOT NULL,
      receipt_note TEXT,
      reviewed_by_id TEXT,
      reviewed_at TEXT,
      review_note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      clinic_id TEXT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      invoice_number TEXT NOT NULL UNIQUE,
      payment_id TEXT,
      plan_name TEXT NOT NULL,
      billing_period TEXT NOT NULL,
      amount_toman INTEGER NOT NULL,
      status TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      due_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clinic_settings (
      clinic_id TEXT PRIMARY KEY REFERENCES clinics(id) ON DELETE CASCADE,
      settings_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS onboarding_progress (
      clinic_id TEXT PRIMARY KEY REFERENCES clinics(id) ON DELETE CASCADE,
      current_step INTEGER NOT NULL DEFAULT 1,
      completed_steps_json TEXT NOT NULL DEFAULT '[]',
      skipped_steps_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      clinic_id TEXT,
      user_id TEXT,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      action TEXT NOT NULL,
      category TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      summary TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      id TEXT PRIMARY KEY,
      settings_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}
