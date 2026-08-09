/**
 * The application shell's copy, in both languages it ships in.
 *
 * The shell was bilingual on screen — English headings sitting next to Arabic
 * ones so both languages were visible at once. That is a language *sampler*,
 * not a localised product: a shopper reads one language, and seeing the other
 * beside it is noise. The interface now renders in exactly one, English by
 * default, and the switcher in the navbar is the only place both appear —
 * because that control's job is to name the choice.
 *
 * Flat, dotted keys on purpose. Nested objects make "does Arabic have every
 * key English has?" a recursive question; flat keys make it a set comparison,
 * which both the compiler and the test below can answer at a glance.
 *
 * This is the *shell's* dictionary. A generated storefront carries its own
 * language in its own data and is not translated here — an Arabic store inside
 * an English dashboard is correct, and StoreRenderer sets its own `dir`.
 */

export const UI_LOCALES = ["en", "ar"] as const;
export type UiLocale = (typeof UI_LOCALES)[number];

export const en = {
  // ── Global navigation ───────────────────────────────────────────────
  "nav.brand": "Dukkanify",
  "nav.howItWorks": "How it works",
  "nav.showcase": "Showcase",
  "nav.login": "Log in",
  "nav.createStore": "Create store",
  "nav.dashboard": "Dashboard",
  "nav.myStores": "My stores",
  "nav.logout": "Log out",
  "nav.language": "Language",
  "nav.languageEnglish": "English",
  "nav.languageArabic": "العربية",
  "nav.openMenu": "Open menu",
  "nav.closeMenu": "Close menu",
  "nav.account": "Account",

  // ── Dashboard ───────────────────────────────────────────────────────
  "dashboard.welcome": "Welcome",
  "dashboard.yourStores": "Your stores",
  "dashboard.createStore": "Create store",
  "dashboard.emptyTitle": "You haven't created a store yet.",
  "dashboard.emptyAction": "Create your first store",
  "dashboard.updated": "Updated",
  "dashboard.viewLive": "View live",
  "dashboard.edit": "Edit",

  // ── Builder ─────────────────────────────────────────────────────────
  "builder.backToDashboard": "Back to dashboard",
  "builder.breadcrumbEditor": "Editor",
  "builder.untitled": "Dukkanify Builder",
  "builder.save": "Save",
  "builder.saveStore": "Save store",
  "builder.publish": "Publish",
  "builder.unpublish": "Unpublish",
  "builder.viewLive": "View live",
  "builder.undo": "Undo",
  "builder.redo": "Redo",
  "builder.statusLive": "Live",
  "builder.statusDraft": "Draft",
  "builder.statusUnsaved": "Unsaved",
  "builder.unsavedChanges": "Unsaved changes",
  "builder.startOver": "Start over from a new description",
  "builder.prompt": "Prompt",
  "builder.generate": "Generate store",
  "builder.generating": "Generating…",
  "builder.orStartFrom": "Or start from",
  "builder.chooseCategoryEyebrow": "Create your store",
  "builder.chooseCategoryTitle": "What kind of business are you building?",
  "builder.chooseCategoryHint":
    "Pick the trade. You'll describe the shop itself next — the AI reads your words for the rest.",
  "builder.allCategories": "All categories",
  "builder.describeStore": "Describe the store you want to create.",
  "builder.previewPage": "Preview page",
  "builder.viewportDesktop": "Desktop",
  "builder.viewportMobile": "Mobile",
  "builder.pageHome": "Home",
  "builder.pageAbout": "About",
  "builder.pageContact": "Contact",
  "builder.emptyPreview": "Your storefront appears here, the moment it is generated.",

  // ── Landing page ────────────────────────────────────────────────────
  "marketing.youWrite": "You write",
  "marketing.weBuild": "We build",
  "marketing.examplePrompt": "a luxury oud & perfume store for the UAE",
  "marketing.watchBuild": "Watch one build",
  "marketing.noCard": "No card. Runs on a mock model if you have no key.",
  "marketing.secondsLater": "Seconds later",
  "marketing.storeSummary": "Theme · 8 products · 3 pages · all editable",
  "marketing.youGet": "You get",
  "marketing.outTheme": "Theme",
  "marketing.outThemeDesc": "Palette, type, corner radius",
  "marketing.outHero": "Hero",
  "marketing.outHeroDesc": "Headline, subhead, call to action",
  "marketing.outCategories": "Categories",
  "marketing.outCategoriesDesc": "Named by the trade you asked for",
  "marketing.outProducts": "Products",
  "marketing.outProductsDesc": "Eight, priced in minor units",
  "marketing.outPages": "Pages",
  "marketing.outPagesDesc": "Home, About, Contact",
  "marketing.outDirection": "Direction",
  "marketing.outDirectionDesc": "RTL and Arabic type when you ask in Arabic",
  "marketing.footer": "Dukkanify · Dubai",
  "marketing.claimTitle": "The model never writes your shop. It writes the",
  "marketing.claimTitleAccent": "data",
  "marketing.claimBody1":
    "Every generation returns one typed object — palette, eight products, three pages — checked against a schema before anything is stored. Output that fails gets one chance to correct itself, then it is refused.",
  "marketing.claimBody2":
    "Nothing the model produces is ever executed or rendered as markup, so a storefront is the same every time it loads, every edit is undoable, and every save is a version you can go back to.",
  "marketing.pipelineTitle": "One generation",
  "marketing.pipeline1": "your sentence",
  "marketing.pipeline2": "↓ the model answers with JSON",
  "marketing.pipeline3": "checked against the schema",
  "marketing.pipeline4": "↓ once, if it failed",
  "marketing.pipeline5": "stored, rendered, yours to edit",
  "marketing.pipelineNote":
    "The same schema is imported by the server that validates it and the renderer that draws it, so the two cannot disagree.",
} as const;

/**
 * Every key English has, Arabic must have too — enforced by the compiler, not
 * only by the test. Omit one and `ar` fails to typecheck at the point of the
 * omission, which is a better error than a failing assertion in another file.
 */
export type TranslationKey = keyof typeof en;
export type Dictionary = Record<TranslationKey, string>;

export const ar: Dictionary = {
  // ── Global navigation ───────────────────────────────────────────────
  "nav.brand": "دُكّانِفاي",
  "nav.howItWorks": "كيف تعمل",
  "nav.showcase": "معرض المتاجر",
  "nav.login": "تسجيل الدخول",
  "nav.createStore": "أنشئ متجرك",
  "nav.dashboard": "لوحة التحكم",
  "nav.myStores": "متاجري",
  "nav.logout": "تسجيل الخروج",
  "nav.language": "اللغة",
  "nav.languageEnglish": "English",
  "nav.languageArabic": "العربية",
  "nav.openMenu": "افتح القائمة",
  "nav.closeMenu": "أغلق القائمة",
  "nav.account": "الحساب",

  // ── Dashboard ───────────────────────────────────────────────────────
  "dashboard.welcome": "أهلاً",
  "dashboard.yourStores": "متاجرك",
  "dashboard.createStore": "أنشئ متجرًا",
  "dashboard.emptyTitle": "لم تنشئ أي متجر بعد.",
  "dashboard.emptyAction": "أنشئ متجرك الأول",
  "dashboard.updated": "آخر تحديث",
  "dashboard.viewLive": "عرض المتجر",
  "dashboard.edit": "تحرير",

  // ── Builder ─────────────────────────────────────────────────────────
  "builder.backToDashboard": "العودة إلى لوحة التحكم",
  "builder.breadcrumbEditor": "المحرر",
  "builder.untitled": "منشئ دُكّانِفاي",
  "builder.save": "حفظ",
  "builder.saveStore": "حفظ المتجر",
  "builder.publish": "نشر",
  "builder.unpublish": "إلغاء النشر",
  "builder.viewLive": "عرض المتجر",
  "builder.undo": "تراجع",
  "builder.redo": "إعادة",
  "builder.statusLive": "منشور",
  "builder.statusDraft": "مسودة",
  "builder.statusUnsaved": "غير محفوظ",
  "builder.unsavedChanges": "تغييرات غير محفوظة",
  "builder.startOver": "ابدأ من وصف جديد",
  "builder.prompt": "الوصف",
  "builder.generate": "أنشئ المتجر",
  "builder.generating": "جارٍ الإنشاء…",
  "builder.orStartFrom": "أو ابدأ من",
  "builder.chooseCategoryEyebrow": "أنشئ متجرك",
  "builder.chooseCategoryTitle": "ما نوع النشاط الذي تبنيه؟",
  "builder.chooseCategoryHint":
    "اختر المجال، ثم صف المتجر نفسه — والذكاء الاصطناعي يقرأ كلماتك ليتولى الباقي.",
  "builder.allCategories": "كل الفئات",
  "builder.describeStore": "صف المتجر الذي تريد إنشاءه.",
  "builder.previewPage": "صفحة المعاينة",
  "builder.viewportDesktop": "سطح المكتب",
  "builder.viewportMobile": "الجوال",
  "builder.pageHome": "الرئيسية",
  "builder.pageAbout": "من نحن",
  "builder.pageContact": "تواصل معنا",
  "builder.emptyPreview": "ستظهر واجهة متجرك هنا فور إنشائها.",
  // ── Landing page ────────────────────────────────────────────────────
  "marketing.youWrite": "أنت تكتب",
  "marketing.weBuild": "ونحن نبني",
  "marketing.examplePrompt": "متجر عطور وعود فاخر لدولة الإمارات",
  "marketing.watchBuild": "شاهد متجرًا يُبنى",
  "marketing.noCard": "بدون بطاقة. ويعمل بنموذج تجريبي إن لم يكن لديك مفتاح.",
  "marketing.secondsLater": "بعد ثوانٍ",
  "marketing.storeSummary": "هوية بصرية · ٨ منتجات · ٣ صفحات · كلها قابلة للتحرير",
  "marketing.youGet": "ما تحصل عليه",
  "marketing.outTheme": "الهوية البصرية",
  "marketing.outThemeDesc": "الألوان والخطوط واستدارة الحواف",
  "marketing.outHero": "الواجهة الرئيسية",
  "marketing.outHeroDesc": "عنوان ووصف وزر دعوة للتسوق",
  "marketing.outCategories": "الفئات",
  "marketing.outCategoriesDesc": "بأسماء المجال الذي طلبته",
  "marketing.outProducts": "المنتجات",
  "marketing.outProductsDesc": "ثمانية، بأسعار بالوحدات الصغرى",
  "marketing.outPages": "الصفحات",
  "marketing.outPagesDesc": "الرئيسية، من نحن، تواصل معنا",
  "marketing.outDirection": "اتجاه الكتابة",
  "marketing.outDirectionDesc": "من اليمين إلى اليسار وخط عربي عند الطلب بالعربية",
  "marketing.footer": "دُكّانِفاي · دبي",
  "marketing.claimTitle": "النموذج لا يكتب متجرك، بل يكتب",
  "marketing.claimTitleAccent": "البيانات",
  "marketing.claimBody1":
    "كل عملية إنشاء تُعيد كائنًا واحدًا محدد النوع — الألوان وثمانية منتجات وثلاث صفحات — يُفحص أمام المخطط قبل حفظ أي شيء. وما يفشل يُمنح فرصة واحدة للتصحيح، ثم يُرفض.",
  "marketing.claimBody2":
    "لا شيء ينتجه النموذج يُنفَّذ أو يُعرض كشيفرة، لذا تظهر الواجهة كما هي في كل مرة، وكل تعديل قابل للتراجع، وكل حفظ نسخة يمكنك العودة إليها.",
  "marketing.pipelineTitle": "عملية إنشاء واحدة",
  "marketing.pipeline1": "جملتك",
  "marketing.pipeline2": "↓ النموذج يجيب ببيانات JSON",
  "marketing.pipeline3": "تُفحص أمام المخطط",
  "marketing.pipeline4": "↓ مرة واحدة، إن فشلت",
  "marketing.pipeline5": "تُحفظ وتُعرض، وهي ملكك لتحررها",
  "marketing.pipelineNote":
    "المخطط نفسه يستورده الخادم الذي يتحقق منه والمُصيّر الذي يرسمه، فلا يمكن أن يختلفا.",
};

export const DICTIONARIES: Record<UiLocale, Dictionary> = { en, ar };

/** Right-to-left is a property of the language, so it lives with the language. */
export function directionOf(locale: UiLocale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}
