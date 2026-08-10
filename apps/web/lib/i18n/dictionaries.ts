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
  // Split either side of a number because `t` takes a key and returns a string,
  // with no interpolation. Both languages happen to put the count in the same
  // position, so two fragments compose correctly in each — a third language
  // that does not would need `t` to take parameters rather than another
  // fragment bolted on.
  "builder.promptTooLong": "Your description is too long. Remove",
  "builder.promptOverBy": "characters to generate.",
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
  // ── How a shop gets made. Four steps, because that is how many there are:
  // any more and the page is padding, any fewer and it is hiding something.
  "marketing.stepsLabel": "How it works",
  "marketing.stepsTitle": "Four steps, one sentence, about a minute.",
  "marketing.step1Title": "Describe the shop",
  "marketing.step1Body":
    "One sentence, in English or Arabic. \u201cA luxury oud house in Dubai\u201d is enough. Name the trade, the city, the customer \u2014 the more specific the sentence, the less generic the shop.",
  "marketing.step2Title": "Generate",
  "marketing.step2Body":
    "The model answers with data, never markup: a palette, eight priced products, categories, three pages. Every field is checked against the schema before anything is kept.",
  "marketing.step3Title": "Edit anything, live",
  "marketing.step3Body":
    "Change a headline, a colour, a price. The preview redraws as you type, with undo and redo, and no round trip to the model.",
  "marketing.step4Title": "Publish",
  "marketing.step4Body":
    "Your storefront goes live on its own address, in the language it was written in \u2014 right to left when that language is Arabic.",
  "marketing.stepsFoot": "No card. Runs on a mock model if you have no key.",

  // ── Who is asking. Short, factual, no adjectives about ourselves.
  "marketing.aboutLabel": "About",
  "marketing.aboutTitle":
    "An AI commerce platform built for this market, not translated into it.",
  "marketing.aboutBody1":
    "Dukkanify is not a marketplace. It is a multi-tenant commerce platform with the generation step moved to the front: the depth you would expect from Shopify, the speed of writing a sentence, and a visual and commercial identity that is Arab and Emirati by default rather than by localisation.",
  "marketing.aboutBody2":
    "That default is the whole argument. Arabic is not a translation layer bolted to an English product \u2014 direction, typography and copy are decided by the store\u2019s own language, so an Arabic shop is a first-class shop.",
  "marketing.aboutStat1": "Trades supported",
  "marketing.aboutStat2": "Products per store",
  "marketing.aboutStat3": "Languages, per store",
  "marketing.aboutStat4": "Based in",
  "marketing.aboutStat4Value": "Dubai",

  // ── Contact. Real details, so the footer is a way to reach us.
  "marketing.contactLabel": "Contact",
  "marketing.contactVisit": "Visit",
  "marketing.contactAddress":
    "Al Saqr Business Tower 4, Sheikh Zayed Road, Trade Centre First, Dubai, UAE",
  "marketing.contactCall": "Call",
  "marketing.contactEmail": "Email",
  "marketing.footerRights": "Built in Dubai.",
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

  // ── System pages ────────────────────────────────────────────────────
  "system.notFoundEyebrow": "404",
  "system.notFoundTitle": "This page doesn't exist",
  "system.notFoundBody":
    "The store you're looking for may have been unpublished, renamed, or never existed.",
  "system.backToDukkanify": "Back to Dukkanify",
  "system.errorTitle": "Something went wrong",
  "system.errorBody":
    "We hit an unexpected problem loading this page. Trying again usually works.",
  "system.errorReference": "Reference",
  "system.tryAgain": "Try again",
  "system.backToDashboard": "Back to dashboard",

  // ── Builder editor ──────────────────────────────────────────────────
  "editor.store": "Store",
  "editor.theme": "Theme",
  "editor.page": "Page",
  "editor.products": "Products",
  "editor.storeName": "Store name",
  "editor.description": "Description",
  "editor.pageTitle": "Page title",
  "editor.hero": "Hero",
  "editor.headline": "Headline",
  "editor.subheadline": "Subheadline",
  "editor.buttonLabel": "Button label",
  "editor.categories": "Categories",
  "editor.categoriesHint": "Categories (comma separated)",
  "editor.title": "Title",
  "editor.body": "Body",
  "editor.email": "Email",
  "editor.phone": "Phone",
  "editor.address": "Address",
  "editor.price": "Price",
  "editor.category": "Category",
  "editor.rewriteWithAi": "Rewrite with AI",
  "editor.rewriting": "Rewriting…",
  "editor.saveToRewrite": "Save the store to rewrite a section with AI.",
  "editor.saveChangesFirst":
    "Save your changes first — rewriting works on the saved store.",
  "editor.primary": "Primary",
  "editor.secondary": "Secondary",
  "editor.background": "Background",
  "editor.foreground": "Foreground",
  "editor.accent": "Accent",
  "editor.headingFont": "Heading font",
  "editor.bodyFont": "Body font",
  "editor.radius": "Corner radius",
  "editor.name": "Name",
  "publish.viewLiveStorefront": "View live storefront",
  "conflict.reloadTheirs": "Reload theirs",
  "live.loadLatest": "Load the latest version",
  "live.updatedElsewhere": "This store was just updated somewhere else.",
  "versions.history": "History",
  "versions.loadFailed": "Could not load history",
  "versions.restoreFailed": "Restore failed",

  // ── Publish, versions, conflicts ────────────────────────────────────
  "publish.status": "Status",
  "publish.live": "Live",
  "publish.draft": "Draft",
  "publish.publishStore": "Publish store",
  "publish.unpublish": "Unpublish",
  "publish.viewStore": "View store",
  "versions.title": "Version history",
  "versions.restore": "Restore",
  "versions.restoring": "Restoring…",
  "versions.empty": "No versions yet. Saving the store creates one.",
  "versions.current": "Current",
  "conflict.reload": "Reload",
  "conflict.overwrite": "Overwrite",
  "live.changedElsewhere": "This store changed in another tab.",
  "live.reload": "Reload it",
  "live.localEdits": "Reloading will discard your unsaved edits.",
  "stage.started": "Understanding your request",
  "stage.theme": "Creating visual identity",
  "stage.categories": "Curating categories",
  "stage.products": "Generating products",
  "stage.pages": "Building pages",
  "stage.validating": "Validating the store",
  "stage.completed": "Store ready",
  "builder.tagline":
    "Describe your shop. The AI produces a validated store; you edit it live.",
  "builder.storeLanguage": "Store language",
  "builder.marketAuto": "Auto",
  "dashboard.loadMore": "Load more",
  "dashboard.loading": "Loading…",
  "dashboard.loadMoreError": "Could not load more stores.",
  "dashboard.genericError": "Something went wrong.",
  "dashboard.loadFailed": "We couldn\u2019t load your stores",
  "stores.title": "My stores",
  "stores.subtitle": "Every store on this account.",
  "stores.open": "Open",
  "stores.created": "Created",
  "stores.emptyTitle": "No stores yet",
  "stores.emptyBody": "Describe a shop and the AI builds it. It takes about a minute.",
  "stores.count": "stores",
  "stores.countOne": "store",
  "auth.signInTitle": "Sign in to Dukkanify",
  "auth.signInHint": "New here? Signing in creates your account.",
  "auth.continueWithGoogle": "Continue with Google",
  "auth.continueAsDemo": "Continue as demo user",
  "auth.signingIn": "Signing in…",
  "auth.signInError": "Could not sign in.",
  "auth.devNote":
    "Development sign-in, enabled by ENABLE_DEV_LOGIN. Not available in production.",
  "auth.noMethod":
    "No sign-in method is configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or ENABLE_DEV_LOGIN for local work.",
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
  "builder.promptTooLong": "الوصف أطول من المسموح. احذف",
  "builder.promptOverBy": "حرفًا لتتمكن من الإنشاء.",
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
  "marketing.stepsLabel": "كيف يعمل",
  "marketing.stepsTitle": "أربع خطوات، جملة واحدة، دقيقة تقريبًا.",
  "marketing.step1Title": "صِف المتجر",
  "marketing.step1Body":
    "جملة واحدة، بالعربية أو الإنجليزية. «دار عود فاخرة في دبي» تكفي. اذكر المجال والمدينة والعميل — كلما كانت الجملة أدق، قلّ عموم المتجر.",
  "marketing.step2Title": "أنشئ",
  "marketing.step2Body":
    "النموذج يعيد بيانات لا شيفرة: لوحة ألوان، ثمانية منتجات بأسعارها، فئات، وثلاث صفحات. كل حقل يُفحص أمام العقد قبل أن يُحفظ شيء.",
  "marketing.step3Title": "عدّل كل شيء مباشرة",
  "marketing.step3Body":
    "غيّر عنوانًا أو لونًا أو سعرًا، وتتحدث المعاينة أثناء الكتابة، مع تراجع وإعادة، ودون رحلة جديدة إلى النموذج.",
  "marketing.step4Title": "انشر",
  "marketing.step4Body":
    "متجرك ينشر على عنوانه الخاص، وباللغة التي كُتب بها — من اليمين إلى اليسار حين تكون تلك اللغة العربية.",
  "marketing.stepsFoot": "بدون بطاقة. ويعمل بنموذج تجريبي إن لم يكن لديك مفتاح.",

  "marketing.aboutLabel": "من نحن",
  "marketing.aboutTitle":
    "منصة تجارة بالذكاء الاصطناعي بُنيت لهذا السوق، لا تُرجمت إليه.",
  "marketing.aboutBody1":
    "دُكّانِفاي ليست سوقًا إلكترونيًا، بل منصة تجارة متعددة المستأجرين نُقلت فيها خطوة التوليد إلى المقدمة: عمق تتوقعه من Shopify، وسرعة كتابة جملة، وهوية بصرية وتجارية عربية وإماراتية بالأصل لا بالتعريب.",
  "marketing.aboutBody2":
    "هذا الأصل هو جوهر الفكرة. العربية ليست طبقة ترجمة مُلحقة بمنتج إنجليزي — الاتجاه والخطوط والنصوص تقررها لغة المتجر نفسه، فيكون المتجر العربي متجرًا من الدرجة الأولى.",
  "marketing.aboutStat1": "مجالات تجارية",
  "marketing.aboutStat2": "منتجًا لكل متجر",
  "marketing.aboutStat3": "لغتان في كل متجر",
  "marketing.aboutStat4": "مقرنا",
  "marketing.aboutStat4Value": "دبي",

  "marketing.contactLabel": "تواصل معنا",
  "marketing.contactVisit": "العنوان",
  "marketing.contactAddress":
    "برج الصقر التجاري ٤، شارع الشيخ زايد، المركز التجاري الأول، دبي، الإمارات",
  "marketing.contactCall": "هاتف",
  "marketing.contactEmail": "بريد",
  "marketing.footerRights": "صُنع في دبي.",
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
  // ── System pages ────────────────────────────────────────────────────
  "system.notFoundEyebrow": "٤٠٤",
  "system.notFoundTitle": "هذه الصفحة غير موجودة",
  "system.notFoundBody":
    "المتجر الذي تبحث عنه ربما أُلغي نشره أو غُيّر اسمه أو لم يكن موجودًا أصلًا.",
  "system.backToDukkanify": "العودة إلى دُكّانِفاي",
  "system.errorTitle": "حدث خطأ ما",
  "system.errorBody":
    "واجهنا مشكلة غير متوقعة في تحميل الصفحة. غالبًا تنجح إعادة المحاولة.",
  "system.errorReference": "المرجع",
  "system.tryAgain": "حاول مرة أخرى",
  "system.backToDashboard": "العودة إلى لوحة التحكم",

  // ── Builder editor ──────────────────────────────────────────────────
  "editor.store": "المتجر",
  "editor.theme": "الهوية البصرية",
  "editor.page": "الصفحة",
  "editor.products": "المنتجات",
  "editor.storeName": "اسم المتجر",
  "editor.description": "الوصف",
  "editor.pageTitle": "عنوان الصفحة",
  "editor.hero": "الواجهة الرئيسية",
  "editor.headline": "العنوان",
  "editor.subheadline": "العنوان الفرعي",
  "editor.buttonLabel": "نص الزر",
  "editor.categories": "الفئات",
  "editor.categoriesHint": "الفئات (مفصولة بفواصل)",
  "editor.title": "العنوان",
  "editor.body": "النص",
  "editor.email": "البريد الإلكتروني",
  "editor.phone": "الهاتف",
  "editor.address": "العنوان البريدي",
  "editor.price": "السعر",
  "editor.category": "الفئة",
  "editor.rewriteWithAi": "أعد الصياغة بالذكاء الاصطناعي",
  "editor.rewriting": "جارٍ إعادة الصياغة…",
  "editor.saveToRewrite": "احفظ المتجر لإعادة صياغة قسم بالذكاء الاصطناعي.",
  "editor.saveChangesFirst":
    "احفظ تغييراتك أولًا — إعادة الصياغة تعمل على المتجر المحفوظ.",
  "editor.primary": "اللون الأساسي",
  "editor.secondary": "اللون الثانوي",
  "editor.background": "الخلفية",
  "editor.foreground": "لون النص",
  "editor.accent": "لون التمييز",
  "editor.headingFont": "خط العناوين",
  "editor.bodyFont": "خط النص",
  "editor.radius": "استدارة الحواف",
  "editor.name": "الاسم",
  "publish.viewLiveStorefront": "عرض المتجر المنشور",
  "conflict.reloadTheirs": "تحميل نسختهم",
  "live.loadLatest": "حمّل أحدث نسخة",
  "live.updatedElsewhere": "جرى تحديث هذا المتجر في مكان آخر للتو.",
  "versions.history": "السجل",
  "versions.loadFailed": "تعذّر تحميل السجل",
  "versions.restoreFailed": "تعذّرت الاستعادة",

  // ── Publish, versions, conflicts ────────────────────────────────────
  "publish.status": "الحالة",
  "publish.live": "منشور",
  "publish.draft": "مسودة",
  "publish.publishStore": "انشر المتجر",
  "publish.unpublish": "إلغاء النشر",
  "publish.viewStore": "عرض المتجر",
  "versions.title": "سجل النسخ",
  "versions.restore": "استعادة",
  "versions.restoring": "جارٍ الاستعادة…",
  "versions.empty": "لا توجد نسخ بعد. حفظ المتجر ينشئ واحدة.",
  "versions.current": "الحالية",
  "conflict.reload": "إعادة التحميل",
  "conflict.overwrite": "الكتابة فوقها",
  "live.changedElsewhere": "تغيّر هذا المتجر في تبويب آخر.",
  "live.reload": "أعد تحميله",
  "live.localEdits": "إعادة التحميل ستتجاهل تعديلاتك غير المحفوظة.",
  "stage.started": "نفهم طلبك",
  "stage.theme": "ننشئ الهوية البصرية",
  "stage.categories": "ننسّق الفئات",
  "stage.products": "ننشئ المنتجات",
  "stage.pages": "نبني الصفحات",
  "stage.validating": "نتحقق من المتجر",
  "stage.completed": "المتجر جاهز",
  "builder.tagline":
    "صف متجرك. الذكاء الاصطناعي ينشئ متجرًا مُتحققًا منه، وأنت تحرره مباشرة.",
  "builder.storeLanguage": "لغة المتجر",
  "builder.marketAuto": "تلقائي",
  "dashboard.loadMore": "عرض المزيد",
  "dashboard.loading": "جارٍ التحميل…",
  "dashboard.loadMoreError": "تعذّر تحميل مزيد من المتاجر.",
  "dashboard.genericError": "حدث خطأ ما.",
  "dashboard.loadFailed": "تعذّر تحميل متاجرك",
  "stores.title": "متاجري",
  "stores.subtitle": "كل المتاجر في هذا الحساب.",
  "stores.open": "فتح",
  "stores.created": "أُنشئ",
  "stores.emptyTitle": "لا توجد متاجر بعد",
  "stores.emptyBody": "صف متجرًا وسينشئه الذكاء الاصطناعي. يستغرق الأمر نحو دقيقة.",
  "stores.count": "متجرًا",
  "stores.countOne": "متجر",
  "auth.signInTitle": "تسجيل الدخول إلى دُكّانِفاي",
  "auth.signInHint": "جديد هنا؟ تسجيل الدخول ينشئ حسابك.",
  "auth.continueWithGoogle": "المتابعة عبر Google",
  "auth.continueAsDemo": "المتابعة كمستخدم تجريبي",
  "auth.signingIn": "جارٍ تسجيل الدخول…",
  "auth.signInError": "تعذّر تسجيل الدخول.",
  "auth.devNote":
    "تسجيل دخول للتطوير، مفعّل عبر ENABLE_DEV_LOGIN. غير متاح في بيئة الإنتاج.",
  "auth.noMethod":
    "لا توجد طريقة تسجيل دخول مهيأة. اضبط GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET، أو فعّل ENABLE_DEV_LOGIN للعمل محليًا.",
};

export const DICTIONARIES: Record<UiLocale, Dictionary> = { en, ar };

/** Right-to-left is a property of the language, so it lives with the language. */
export function directionOf(locale: UiLocale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}
