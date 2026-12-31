export * from "./data/constants";
export * from "./data/core";
export * from "./data/clinical";
export * from "./data/operations";
export * from "./data/engagement";
export * from "./scenarios/patient-lifecycle";

export const DEMO_ACCOUNTS = [
  {
    email: "owner@labkhand.ir",
    password: "ClinicFlow@1404",
    roleKey: "clinic_owner" as const,
    label: "مالک کلینیک",
    name: "دکتر آرش کریمی",
    clinic: "کلینیک دندانپزشکی لبخند نوین",
  },
  {
    email: "manager@labkhand.ir",
    password: "ClinicFlow@1404",
    roleKey: "clinic_admin" as const,
    label: "مدیر اجرایی",
    name: "مریم نادری",
    clinic: "کلینیک دندانپزشکی لبخند نوین",
  },
  {
    email: "doctor@labkhand.ir",
    password: "ClinicFlow@1404",
    roleKey: "doctor" as const,
    label: "پزشک / متخصص",
    name: "دکتر نیلوفر فرهادی",
    clinic: "کلینیک دندانپزشکی لبخند نوین",
  },
  {
    email: "reception@labkhand.ir",
    password: "ClinicFlow@1404",
    roleKey: "receptionist" as const,
    label: "پذیرش / پیگیری",
    name: "الهام صادقی",
    clinic: "کلینیک دندانپزشکی لبخند نوین",
  },
  {
    email: "admin@clinicflow.ir",
    password: "ClinicFlow@1404",
    roleKey: "super_admin" as const,
    label: "مدیر کل پلتفرم",
    name: "سهراب رضایی",
    clinic: "پنل مدیریت SaaS",
  },
];
