/**
 * Arabic messages of messaging, notifications and reviews (Stage 7). Part of
 * the `ar` catalog (`getMessages().messaging`, `.notifications`, `.reviewing`).
 */

type Data = Readonly<Record<string, unknown>>;
const text = (data: Data, key: string, fallback = ""): string => {
  const value = data[key];
  return typeof value === "string" && value ? value : fallback;
};

export const messagingAr = {
  title: "الرسائل",
  subtitle: "أسئلة الأهالي والمدرّبين في مكان واحد.",
  empty: "لا توجد رسائل بعد.",
  emptyParent: "لا توجد رسائل بعد. يمكنك سؤال أي مدرّب من صفحته أو من صفحة الدورة.",
  emptyInstructor: "لا توجد رسائل بعد. تصلك هنا أسئلة الأهالي عن دوراتك.",
  browse: "تصفّح الدورات",
  backToList: "كل الرسائل",
  about: (title: string) => `بخصوص: ${title}`,
  general: "سؤال عام",
  you: "أنت",
  unread: "غير مقروءة",
  unreadCount: (n: number) => `${n} غير مقروءة`,
  locked: "أُغلقت هذه المحادثة من قبل إدارة المنصة، ولا يمكن إرسال رسائل جديدة.",
  held: "بانتظار مراجعة الإدارة: يبدو أنها تحتوي على وسيلة تواصل خارجية. تصل للطرف الآخر بعد الموافقة.",
  hidden: "أخفت إدارة المنصة هذه الرسالة.",
  flags: { phone: "رقم هاتف", email: "بريد إلكتروني", link: "رابط", social: "تطبيق تواصل" } as Record<
    string,
    string
  >,
  composer: {
    label: "رسالتك",
    placeholder: "اكتب رسالتك…",
    hint: "حتى 2000 حرف. لا تشاركوا بيانات حساسة أو تفاصيل دفع.",
    send: "إرسال",
    sent: "أُرسلت الرسالة.",
    heldNotice: "أُرسلت، وستصل بعد مراجعة الإدارة لأنها تحتوي على وسيلة تواصل خارجية.",
  },
  ask: {
    button: "اسأل المدرّب",
    title: (name: string) => `سؤال إلى ${name}`,
    aboutCourse: (title: string) => `عن دورة «${title}»`,
    placeholder: "مثلًا: هل الدورة مناسبة لطفل عمره 7 سنوات لم يتدرّب من قبل؟",
    send: "إرسال السؤال",
    cancel: "تراجع",
    signIn: "سجّل الدخول لتسأل المدرّب",
    parentsOnly: "الأسئلة متاحة لحسابات الأهالي.",
    privacy: "يرى المدرّب اسمك ورسالتك فقط. رقم هاتفك لا يُشارَك عبر الرسائل.",
  },
  autoRefresh: "تُحدَّث المحادثة تلقائيًا.",
  errors: {
    empty: "اكتب رسالة.",
    tooLong: "الرسالة طويلة جدًا (حتى 2000 حرف).",
    locked: "المحادثة مغلقة.",
    unavailable: "لا يمكن مراسلة هذا الحساب حاليًا.",
    notFound: "المحادثة غير موجودة.",
    parentsOnly: "بدء المحادثات متاح لحسابات الأهالي فقط.",
    rateLimited: "أرسلت رسائل كثيرة خلال وقت قصير. انتظر قليلًا ثم حاول مجددًا.",
    generic: "تعذّر إرسال الرسالة. حاول مرة أخرى.",
  },
};

export const notificationsAr = {
  title: "الإشعارات",
  subtitle: "آخر ما حدث في تسجيلاتك ورسائلك وتقييماتك.",
  empty: "لا توجد إشعارات.",
  /** Accessible names of the header icons; `count` is the visible badge text ("3", "99+"). */
  bell: (count: string) => (count ? `الإشعارات، ${count} جديدة` : "الإشعارات"),
  messagesLink: (count: string) => (count ? `الرسائل، ${count} غير مقروءة` : "الرسائل"),
  markAllRead: "تحديد الكل كمقروء",
  markedRead: "تم تحديد كل الإشعارات كمقروءة.",
  newLabel: "جديد",
  open: "فتح",
  /** Text by notification type; unknown types fall back to the stored title/body. */
  types: {
    "booking.requested": (d: Data) => ({
      title: `طلب تسجيل جديد: ${text(d, "course_title")}`,
      body: `${text(d, "child_name")} — بانتظار تأكيدك.`,
    }),
    "booking.paid": (d: Data) => ({
      title: `تسجيل جديد مدفوع: ${text(d, "course_title")}`,
      body: `${text(d, "child_name")} — تأكّد التسجيل تلقائيًا بعد الدفع.`,
    }),
    "booking.confirmed": (d: Data) => ({
      title: `تأكّد التسجيل: ${text(d, "course_title")}`,
      body: `${text(d, "child_name")} مسجّل/ة في الدورة.`,
    }),
    "booking.rejected": (d: Data) => ({
      title: `لم يُقبل طلب التسجيل: ${text(d, "course_title")}`,
      body: text(d, "reason"),
    }),
    "booking.canceled": (d: Data) => ({
      title: `أُلغي التسجيل: ${text(d, "course_title")}`,
      body: [text(d, "child_name"), text(d, "reason")].filter(Boolean).join(" — "),
    }),
    "review.invite": (d: Data) => ({
      title: `كيف كانت دورة «${text(d, "course_title")}»؟`,
      body: "شاركوا تجربتكم بتقييم قصير يساعد الأهالي الآخرين.",
    }),
    "refund.completed": (d: Data) => ({
      title: `أُعيد مبلغ إليك: ${text(d, "course_title")}`,
      body: "",
    }),
    "instructor.approved": () => ({
      title: "تم اعتماد حسابك كمدرّب",
      body: "صفحتك ودوراتك المنشورة تظهر الآن للأهالي.",
    }),
    "instructor.reinstated": () => ({ title: "أُعيد تفعيل صفحتك", body: "" }),
    "instructor.rejected": (d: Data) => ({ title: "لم يُقبل طلب الانضمام", body: text(d, "reason") }),
    "instructor.suspended": (d: Data) => ({ title: "أُوقفت صفحتك مؤقتًا", body: text(d, "reason") }),
    "course.approved": (d: Data) => ({ title: `نُشرت دورتك: ${text(d, "course_title")}`, body: "" }),
    "course.returned": (d: Data) => ({
      title: `أُعيدت دورتك للتعديل: ${text(d, "course_title")}`,
      body: text(d, "reason"),
    }),
    "course.reinstated": (d: Data) => ({ title: `أُعيد نشر دورتك: ${text(d, "course_title")}`, body: "" }),
    "course.suspended": (d: Data) => ({
      title: `أُوقفت دورتك: ${text(d, "course_title")}`,
      body: text(d, "reason"),
    }),
    "message.received": (d: Data) => ({ title: `رسالة جديدة من ${text(d, "sender_name")}`, body: "" }),
    "message.reminder": () => ({
      title: "رسالة بانتظار ردّك",
      body: "الردّ السريع يزيد ثقة الأهالي ويرفع فرص التسجيل.",
    }),
    "review.received": (d: Data) => ({
      title: `تقييم جديد (${String(d.rating ?? "")}★) لدورة ${text(d, "course_title")}`,
      body: "",
    }),
    "review.replied": (d: Data) => ({
      title: `ردّ المدرّب على تقييمك لدورة ${text(d, "course_title")}`,
      body: "",
    }),
    "trial.ending": (d: Data) => ({
      title: `الفترة التجريبية تنتهي خلال ${String(d.days ?? "")} أيام أو أقل`,
      body: "اختر باقة لتبقى دوراتك منشورة بعد انتهائها.",
    }),
  } as Record<string, (data: Data) => { title: string; body: string }>,
};

export const reviewingAr = {
  form: {
    title: "قيّم الدورة",
    editTitle: "تقييمك",
    hint: "تقييمك يظهر للأهالي باسمك الأول والحرف الأول من اسم العائلة فقط.",
    rating: "التقييم",
    stars: (n: number) => `${n} من 5`,
    comment: "رأيك",
    commentHint: "ماذا أعجبك؟ ما الذي يمكن تحسينه؟ حتى 2000 حرف.",
    submit: "نشر التقييم",
    update: "حفظ التعديل",
    saved: "شكرًا! نُشر تقييمك.",
    hidden: (reason: string) => `أخفت إدارة المنصة تقييمك: ${reason}`,
    notYet: "يمكنك تقييم الدورة بعد بدايتها.",
  },
  instructor: {
    title: "التقييمات",
    subtitle: "تقييمات الأهالي لدوراتك. ردّك يظهر تحت التقييم.",
    empty: "لا توجد تقييمات بعد.",
    reply: "ردّ",
    editReply: "تعديل الرد",
    replyLabel: "ردّك (يظهر للجميع)",
    replyHint: "اترك النص فارغًا واحفظ لحذف الرد.",
    saveReply: "حفظ الرد",
    replySaved: "تم حفظ الرد.",
    report: "إبلاغ الإدارة",
    reportLabel: "لماذا يجب مراجعة هذا التقييم؟",
    reportHint: "مثلًا: لا يخصّ الدورة، أو يحتوي على إساءة. يبقى التقييم ظاهرًا حتى قرار الإدارة.",
    sendReport: "إرسال البلاغ",
    reported: "أُرسل البلاغ للإدارة.",
    reportedBadge: "قيد مراجعة الإدارة",
    hiddenBadge: "مخفي",
    cancel: "تراجع",
  },
  errors: {
    notAllowed: "يمكن تقييم الدورة فقط بعد بدايتها، وبتسجيل مؤكَّد.",
    hidden: "أخفت الإدارة هذا التقييم، فلا يمكن تعديله.",
    rating: "اختر عدد النجوم.",
    commentTooLong: "النص طويل جدًا (حتى 2000 حرف).",
    notFound: "التقييم غير موجود.",
    reason: "اكتب سبب البلاغ.",
    generic: "تعذّر الحفظ. حاول مرة أخرى.",
  },
};
