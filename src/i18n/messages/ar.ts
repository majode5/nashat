/**
 * Arabic UI message catalog (launch locale).
 * Group strings by feature/namespace. Future locales must provide the same keys
 * (enforced by the `Messages` type in ../index.ts).
 */
export const ar = {
  common: {
    loading: "جارٍ التحميل…",
    retry: "حاول مرة أخرى",
    backToHome: "العودة إلى الصفحة الرئيسية",
    optional: "اختياري",
    required: "مطلوب",
    close: "إغلاق",
    currencySymbol: "₪",
    perCourse: "للدورة كاملة",
    years: "سنوات",
    year: "سنة",
    ages: "الأعمار",
    seatsLeft: (count: number) => (count === 1 ? "بقي مكان واحد" : `بقي ${count} أماكن`),
    noSeatsLeft: "لا توجد أماكن شاغرة",
    reviewsCount: (count: number) => (count === 1 ? "تقييم واحد" : `${count} تقييمات`),
    ratingOutOf5: (value: string) => `${value} من 5`,
  },
  layout: {
    skipToContent: "انتقل إلى المحتوى الرئيسي",
    mainNavigation: "التنقل الرئيسي",
    openMenu: "فتح القائمة",
    closeMenu: "إغلاق القائمة",
    footerRights: (year: number, brand: string) => `© ${year} ${brand}. جميع الحقوق محفوظة.`,
  },
  errors: {
    notFoundTitle: "الصفحة غير موجودة",
    notFoundDescription: "ربما تم نقل الصفحة أو حذفها، أو أن الرابط غير صحيح.",
    genericTitle: "حدث خطأ غير متوقع",
    genericDescription: "نعتذر عن ذلك. حاول مرة أخرى بعد قليل.",
  },
  validation: {
    required: "هذا الحقل مطلوب",
    invalidPhone: "رقم الهاتف غير صالح",
    invalidEmail: "البريد الإلكتروني غير صالح",
    invalidId: "المعرّف غير صالح",
    positivePrice: "يجب أن يكون السعر أكبر من صفر",
    tooLong: (max: number) => `النص طويل جدًا (الحد الأقصى ${max} حرفًا)`,
    tooShort: (min: number) => `النص قصير جدًا (الحد الأدنى ${min} أحرف)`,
  },
  courseStatus: {
    draft: "مسودة",
    pending_approval: "بانتظار الموافقة",
    published: "منشورة",
    full: "مكتملة العدد",
    completed: "انتهت",
    expired: "منتهية الصلاحية",
    suspended: "موقوفة",
    archived: "مؤرشفة",
  },
  home: {
    eyebrow: "منصة دورات وأنشطة الأطفال",
    heroDescription:
      "سباحة، كرة قدم، فنون، موسيقى، برمجة وأكثر — اعثروا على الدورة المناسبة لأولادكم حسب العمر والموعد والسعر، وقارنوا بين المدربين والمراكز بسهولة.",
    trustPoints: ["أسعار واضحة ومحددة لكل دورة", "مواعيد وجداول أسبوعية دقيقة", "تقييمات حقيقية من الأهالي"],
    parentsTitle: "للأهالي",
    parentsDescription:
      "كل المعلومات المهمة في صفحة واحدة: السعر الكامل، تاريخ البدء والانتهاء، أيام وساعات اللقاءات، الأعمار المناسبة وعدد الأماكن المتبقية.",
    instructorsTitle: "للمدربين والمراكز",
    instructorsDescription:
      "اعرضوا دوراتكم أمام أهالي منطقتكم، استقبلوا الاستفسارات والتسجيلات، وتابعوا كل شيء من لوحة تحكم واحدة — مع فترة تجربة مجانية.",
    howItWorksTitle: "كيف تعمل نشاط؟",
    steps: [
      { title: "ابحثوا", description: "حسب النشاط، البلد، عمر الطفل، السعر والأيام المناسبة." },
      { title: "قارنوا", description: "الأسعار، الجداول، المدربين والتقييمات — بدون الحاجة لاتصالات كثيرة." },
      { title: "سجّلوا", description: "تواصلوا مع المدرب أو سجّلوا مباشرة عبر المنصة عند توفر الحجز." },
    ],
    categoriesTitle: "مجالات الأنشطة",
  },
} as const;
