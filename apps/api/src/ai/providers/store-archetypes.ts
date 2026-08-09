/**
 * The kinds of shop the deterministic provider knows how to build.
 *
 * `MockProvider` used to recognise two words and otherwise return an oud house,
 * so a merchant who asked for jewellery, abayas or bottled water got perfume
 * with their own brand name stapled on. That made the offline path useless for
 * demonstrating the one thing the product claims — that it responds to what you
 * describe.
 *
 * Each archetype carries the vocabulary a real shop of that kind uses: its
 * categories, product nouns, a plausible price band in minor units, and the
 * copy for its hero and story. Matching is keyword-based and ordered, so the
 * more specific archetype wins when a prompt mentions several.
 *
 * These are still *fixtures*, not intelligence. A real provider writes better
 * copy than this and does not need a lookup table. The point is that the
 * offline path should be recognisably about the right trade.
 */
export interface StoreArchetype {
  readonly id: string;
  /** Matched against the merchant's prompt, in order of specificity. */
  readonly match: RegExp;
  readonly brand: string;
  readonly arabicBrand: string;
  readonly description: string;
  readonly arabicDescription: string;
  readonly headline: string;
  readonly arabicHeadline: string;
  readonly subheadline: string;
  readonly arabicSubheadline: string;
  readonly cta: string;
  readonly arabicCta: string;
  readonly categories: readonly string[];
  /** Product nouns, cycled with the categories to fill the catalogue. */
  readonly products: readonly string[];
  /** Inclusive price band in fils, so a store's prices look like its trade. */
  readonly priceFrom: number;
  readonly priceStep: number;
  readonly story: string;
  readonly arabicStory: string;
}

export const STORE_ARCHETYPES: readonly StoreArchetype[] = [
  {
    id: "jewellery",
    match: /jewel|jewell?ery|gold|diamond|ring|necklace|bracelet|مجوهرات|ذهب/i,
    brand: "Lulwa",
    arabicBrand: "لولوة",
    description: "Fine gold and pearl jewellery, made in the Emirates.",
    arabicDescription: "مجوهرات ذهبية ولؤلؤية فاخرة، صناعة إماراتية.",
    headline: "Heirlooms for the Everyday",
    arabicHeadline: "إرث يُلبس كل يوم",
    subheadline: "Hand-finished gold, pearl and diamond pieces from our Dubai atelier.",
    arabicSubheadline: "قطع من الذهب واللؤلؤ والألماس بلمسة يدوية من مشغلنا في دبي.",
    cta: "View the collection",
    arabicCta: "تصفح المجموعة",
    categories: ["Rings", "Necklaces", "Bracelets", "Gifts"],
    products: ["Pearl", "Gold Band", "Diamond", "Filigree"],
    priceFrom: 95000,
    priceStep: 42000,
    story: "Three generations of goldsmiths, working from the same bench in Deira.",
    arabicStory: "ثلاثة أجيال من الصاغة، من الطاولة ذاتها في ديرة.",
  },
  {
    id: "clothing",
    match:
      /abaya|kaftan|clothing|clothes|fashion|apparel|dress|garment|عباية|أزياء|ملابس/i,
    brand: "Sana",
    arabicBrand: "سنا",
    description: "Modern abayas and kaftans cut for the Gulf climate.",
    arabicDescription: "عبايات وقفاطين عصرية مصممة لمناخ الخليج.",
    headline: "Quiet Luxury, Cut for the Gulf",
    arabicHeadline: "فخامة هادئة، بقصّة خليجية",
    subheadline: "Crepe, silk and linen pieces made in small runs in Abu Dhabi.",
    arabicSubheadline: "قطع من الكريب والحرير والكتان بكميات محدودة في أبوظبي.",
    cta: "Shop the season",
    arabicCta: "تسوق الموسم",
    categories: ["Abayas", "Kaftans", "Scarves", "Bags"],
    products: ["Crepe", "Silk", "Linen", "Embroidered"],
    priceFrom: 45000,
    priceStep: 18000,
    story: "Cut and finished by a team of nine, in a studio off Al Reem Island.",
    arabicStory: "تُفصَّل وتُنهى على يد فريق من تسعة، في استوديو قرب جزيرة الريم.",
  },
  {
    id: "water",
    match: /\bwater\b|bottled|mineral|alkaline|sparkling|مياه|ماء/i,
    brand: "Safa",
    arabicBrand: "صفا",
    description: "Bottled mineral water for hotels, homes and hospitality.",
    arabicDescription: "مياه معدنية معبأة للفنادق والمنازل والضيافة.",
    headline: "Pure Water. Elevated.",
    arabicHeadline: "ماء نقي. بمستوى أرقى.",
    subheadline: "Still and sparkling, in glass, for tables that notice the details.",
    arabicSubheadline: "ساكنة وفوارة، في زجاج، لموائد تلاحظ التفاصيل.",
    cta: "Shop the collection",
    arabicCta: "تسوق المجموعة",
    categories: ["Still Water", "Sparkling Water", "Glass Bottles", "Corporate"],
    products: ["Spring", "Sparkling", "Glass Carafe", "Case of Twelve"],
    priceFrom: 1800,
    priceStep: 3400,
    story: "Drawn from a single source and bottled within the hour.",
    arabicStory: "من مصدر واحد، وتُعبأ خلال ساعة.",
  },
  {
    id: "skincare",
    match: /skincare|skin care|cosmetic|beauty|serum|cream|lotion|عناية|بشرة/i,
    brand: "Ghala",
    arabicBrand: "غلا",
    description: "Botanical skincare formulated for desert climates.",
    arabicDescription: "عناية نباتية بالبشرة مصممة للمناخ الصحراوي.",
    headline: "Skin, Kept Calm",
    arabicHeadline: "بشرة هادئة",
    subheadline: "Camel milk, date seed and rose, in short unfussy routines.",
    arabicSubheadline: "حليب الإبل وبذور التمر والورد، بروتين قصير وبسيط.",
    cta: "Build your routine",
    arabicCta: "ابنِ روتينك",
    categories: ["Cleansers", "Oils", "Masks", "Gifts"],
    products: ["Rose", "Date Seed", "Camel Milk", "Desert Botanical"],
    priceFrom: 12000,
    priceStep: 7500,
    story: "Formulated in Sharjah with a pharmacist and a perfumer.",
    arabicStory: "طُوّرت في الشارقة بالتعاون مع صيدلاني وعطّار.",
  },
  {
    id: "dates",
    match: /\bdates?\b|khajoor|confection|chocolate|تمر|تمور|شوكولا/i,
    brand: "Tamra",
    arabicBrand: "تمرة",
    description: "Emirati dates and chocolate, boxed for giving.",
    arabicDescription: "تمور إماراتية وشوكولاتة، معبأة للإهداء.",
    headline: "The Gift That Is Always Right",
    arabicHeadline: "الهدية التي لا تُخطئ",
    subheadline: "Khalas and Medjool, plain or filled, in boxes made to be handed over.",
    arabicSubheadline: "خلاص ومجدول، سادة أو محشوة، في علب تليق بالإهداء.",
    cta: "Choose a box",
    arabicCta: "اختر علبة",
    categories: ["Dates", "Chocolate", "Gift Boxes", "Corporate"],
    products: ["Khalas", "Medjool", "Pistachio-Filled", "Assorted"],
    priceFrom: 8500,
    priceStep: 9000,
    story: "Packed each morning from farms in Liwa.",
    arabicStory: "تُعبأ كل صباح من مزارع ليوا.",
  },
  {
    id: "coffee",
    match: /coffee|qahwa|espresso|roaster|cafe|café|قهوة/i,
    brand: "Qahwa",
    arabicBrand: "قهوة",
    description: "A specialty roaster working with Gulf and East African farms.",
    arabicDescription: "محمصة مختصة تعمل مع مزارع خليجية وشرق أفريقية.",
    headline: "Roasted This Week, Not Last Season",
    arabicHeadline: "محمّصة هذا الأسبوع، لا الموسم الماضي",
    subheadline: "Single origins and one house blend, roasted in Al Quoz.",
    arabicSubheadline: "أصول مفردة وخلطة واحدة، تُحمّص في القوز.",
    cta: "Shop the roast",
    arabicCta: "تسوق التحميص",
    categories: ["Beans", "Blends", "Brewing", "Gifts"],
    products: ["Ethiopia", "Yemen", "House Blend", "Filter"],
    priceFrom: 6500,
    priceStep: 4000,
    story: "One roaster, one machine, four days a week.",
    arabicStory: "محمّص واحد، وآلة واحدة، أربعة أيام في الأسبوع.",
  },
  {
    // Last: the widest net, and the historical default.
    id: "perfume",
    match: /.*/,
    brand: "Noor",
    arabicBrand: "نور",
    description: "Timeless fragrances inspired by the heritage of the Emirates.",
    arabicDescription: "روائح خالدة مستوحاة من تراث الإمارات.",
    headline: "Discover the Art of Arabian Perfumery",
    arabicHeadline: "اكتشف فن العطور العربية",
    subheadline: "Oud, bukhoor and attar, blended by hand in the Emirates.",
    arabicSubheadline: "عود وبخور وعطر، بمزج يدوي في الإمارات.",
    cta: "Explore the collection",
    arabicCta: "اكتشف المجموعة",
    categories: ["Oud", "Perfume", "Bukhoor", "Gifts"],
    products: ["Royal Oud", "Amber", "Rose Attar", "Bukhoor"],
    priceFrom: 22900,
    priceStep: 4500,
    story: "Blended by hand in a workshop off the Deira creek.",
    arabicStory: "يُمزج يدويًا في ورشة قرب خور ديرة.",
  },
];

/** The first archetype whose vocabulary appears in the prompt. */
export function archetypeFor(prompt: string): StoreArchetype {
  return (
    STORE_ARCHETYPES.find((a) => a.match.test(prompt)) ??
    STORE_ARCHETYPES[STORE_ARCHETYPES.length - 1]!
  );
}
