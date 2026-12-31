export const PATIENT_LIFECYCLE_SCENARIOS = [
  {
    id: "scenario-implant-followup",
    title: "ایمپلنت → تکمیل خدمت → اجرای خودکار → پیگیری روز سوم",
    patientId: "pat-01",
    summary: "بیمار سارا محمدی پس از کاشت ایمپلنت واحد ۳۶، پیامک مراقبتی دریافت کرده و وظیفه پیگیری روز سوم به صورت خودکار ایجاد شده است.",
  },
  {
    id: "scenario-unfinished-treatment",
    title: "درمان نیمه‌تمام عصب‌کشی → نیاز به پیگیری معوق",
    patientId: "pat-04",
    summary: "بیمار امیرحسین جلالی مرحله اول عصب‌کشی را انجام داده و پیگیری روکش نهایی او از سررسید گذشته است.",
  },
  {
    id: "scenario-reactivation",
    title: "بیمار غیرفعال → پیگیری احیا → بازگشت و نوبت جدید",
    patientId: "pat-06",
    summary: "بیمار پویا رستگاری پس از ۴ ماه عدم مراجعه، با تماس پیگیری احیا شده و طرح درمان جدید را پذیرفته است.",
  },
  {
    id: "scenario-noshow-sms-failure",
    title: "عدم حضور → خطای پیامک → تلاش مجدد اتوماسیون",
    patientId: "pat-07",
    summary: "پیامک عدم حضور الناز موسوی با خطای درگاه شبیه‌ساز مواجه شده اما وظیفه پیگیری دستی با موفقیت ساخته شده است.",
  },
];

export const AUTOMATION_SCENARIOS = [
  {
    id: "auto-sim-ok",
    ruleId: "rule-post-implant",
    description: "اجرای کامل زنجیره اکشن‌ها با پیشگیری از اجرای تکراری (Idempotency Key).",
  },
  {
    id: "auto-sim-partial",
    ruleId: "rule-noshow-recovery",
    description: "خطای موقت ارسال پیامک همراه با موفقیت ساخت تسک پیگیری و افزودن برچسب.",
  },
];
