import type { ClinicType, FollowUpCategory } from "@/types/domain";

export interface ClinicTemplatePreset {
  type: ClinicType;
  label: string;
  labelEn: string;
  description: string;
  categories: { name: string; nameEn: string }[];
  services: { name: string; nameEn: string; categoryIndex: number; duration: number; followUpDays: number }[];
  followUpTemplates: { title: string; category: FollowUpCategory; daysAfter: number }[];
}

export const CLINIC_TYPE_PRESETS: ClinicTemplatePreset[] = [
  {
    type: "dental",
    label: "کلینیک دندانپزشکی",
    labelEn: "Dental Clinic",
    description: "ایمپلنت، ارتودنسی، زیبایی دندان، عصب‌کشی و یادآوری چکاپ ۶ماهه",
    categories: [
      { name: "درمان‌های عمومی", nameEn: "General Dentistry" },
      { name: "ایمپلنت و جراحی", nameEn: "Implant & Surgery" },
      { name: "زیبایی و ترمیم", nameEn: "Cosmetic" },
      { name: "ارتودنسی", nameEn: "Orthodontics" },
    ],
    services: [
      { name: "جرم‌گیری و بروساژ", nameEn: "Scaling & Polishing", categoryIndex: 0, duration: 40, followUpDays: 180 },
      { name: "عصب‌کشی (اندودانتیکس)", nameEn: "Root Canal Therapy", categoryIndex: 0, duration: 75, followUpDays: 7 },
      { name: "ایمپلنت دندان", nameEn: "Dental Implant", categoryIndex: 1, duration: 90, followUpDays: 14 },
      { name: "لمینت سرامیکی", nameEn: "Ceramic Veneer", categoryIndex: 2, duration: 60, followUpDays: 30 },
      { name: "ویزیت تنظیم ارتودنسی", nameEn: "Ortho Adjustment", categoryIndex: 3, duration: 30, followUpDays: 28 },
    ],
    followUpTemplates: [
      { title: "بررسی وضعیت پس از جراحی ایمپلنت", category: "post_service_follow_up", daysAfter: 3 },
      { title: "یادآوری جرم‌گیری ۶ ماهه", category: "recall_recare", daysAfter: 180 },
      { title: "پیگیری طرح درمان پذیرفته‌نشده", category: "unscheduled_treatment", daysAfter: 10 },
    ],
  },
  {
    type: "beauty",
    label: "کلینیک زیبایی و پوست",
    labelEn: "Beauty & Aesthetic Clinic",
    description: "لیزر موهای زائد، بوتاکس، فیلر، فیشیال و یادآوری تمدید جلسات",
    categories: [
      { name: "لیزر و جوانسازی", nameEn: "Laser & Rejuvenation" },
      { name: "تزریقات زیبایی", nameEn: "Injectables" },
      { name: "مراقبت پوست", nameEn: "Skincare" },
    ],
    services: [
      { name: "لیزر موهای زائد فول‌بادی", nameEn: "Full-Body Laser", categoryIndex: 0, duration: 60, followUpDays: 30 },
      { name: "تزریق بوتاکس", nameEn: "Botox Injection", categoryIndex: 1, duration: 30, followUpDays: 14 },
      { name: "تزریق فیلر لب", nameEn: "Lip Filler", categoryIndex: 1, duration: 45, followUpDays: 10 },
      { name: "فیشیال تخصصی", nameEn: "Clinical Facial", categoryIndex: 2, duration: 60, followUpDays: 28 },
    ],
    followUpTemplates: [
      { title: "بررسی نتیجه ترمیم بوتاکس (روز ۱۴)", category: "post_service_follow_up", daysAfter: 14 },
      { title: "یادآوری جلسه بعدی لیزر", category: "recall_recare", daysAfter: 30 },
    ],
  },
  {
    type: "medical",
    label: "کلینیک پزشکی عمومی / تخصصی",
    labelEn: "Medical Clinic",
    description: "ویزیت تخصصی، بررسی جواب آزمایش، پیگیری دارو و مراقبت مزمن",
    categories: [
      { name: "ویزیت و مشاوره", nameEn: "Consultations" },
      { name: "پایش و کنترل", nameEn: "Monitoring" },
    ],
    services: [
      { name: "ویزیت تخصصی اولیه", nameEn: "Initial Consultation", categoryIndex: 0, duration: 30, followUpDays: 14 },
      { name: "بررسی نتایج آزمایش", nameEn: "Lab Review", categoryIndex: 1, duration: 20, followUpDays: 30 },
      { name: "چکاپ دوره‌ای سلامت", nameEn: "Preventive Checkup", categoryIndex: 1, duration: 45, followUpDays: 180 },
    ],
    followUpTemplates: [
      { title: "پیگیری ارسال جواب آزمایش", category: "post_service_follow_up", daysAfter: 5 },
      { title: "یادآوری ویزیت کنترل ماهانه", category: "recall_recare", daysAfter: 30 },
    ],
  },
  {
    type: "physiotherapy",
    label: "مرکز فیزیوتراپی",
    labelEn: "Physiotherapy Center",
    description: "ارزیابی اولیه، پکیج‌های درمانی جلسه‌ای، مگنت‌تراپی و پیگیری تمرین در منزل",
    categories: [
      { name: "ارزیابی و توانبخشی", nameEn: "Assessment & Rehab" },
      { name: "الکتروتراپی و درمان دستی", nameEn: "Manual & Electrotherapy" },
    ],
    services: [
      { name: "ارزیابی اولیه حرکتی", nameEn: "Initial Movement Assessment", categoryIndex: 0, duration: 45, followUpDays: 3 },
      { name: "جلسه فیزیوتراپی تخصصی", nameEn: "Physiotherapy Session", categoryIndex: 1, duration: 60, followUpDays: 7 },
    ],
    followUpTemplates: [
      { title: "پیگیری ادامه پکیج ۱۰ جلسه‌ای", category: "unscheduled_treatment", daysAfter: 4 },
      { title: "بررسی درد پس از جلسه اول", category: "post_service_follow_up", daysAfter: 2 },
    ],
  },
  {
    type: "other",
    label: "سایر / سفارشی",
    labelEn: "Other / Custom",
    description: "پیکربندی منعطف خدمات، فیلدهای اختصاصی و قالب‌های پیگیری",
    categories: [{ name: "خدمات عمومی", nameEn: "General Services" }],
    services: [{ name: "مشاوره و ارزیابی", nameEn: "Consultation", categoryIndex: 0, duration: 30, followUpDays: 7 }],
    followUpTemplates: [{ title: "پیگیری پس از مراجعه", category: "post_service_follow_up", daysAfter: 7 }],
  },
];

export const TEMPLATE_VARIABLE_KEYS = [
  "patient_name",
  "clinic_name",
  "appointment_date",
  "appointment_time",
  "service_name",
  "doctor_name",
  "clinic_phone",
] as const;

export const SAMPLE_TEMPLATE_VALUES: Record<string, string> = {
  patient_name: "سارا محمدی",
  clinic_name: "کلینیک دندانپزشکی لبخند نوین",
  appointment_date: "۱۴۰۵/۱۰/۱۴",
  appointment_time: "۱۶:۳۰",
  service_name: "ایمپلنت دندان",
  doctor_name: "دکتر آرش کریمی",
  clinic_phone: "021-88442211",
};
