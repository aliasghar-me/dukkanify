/**
 * Dukkanify's ten platform categories.
 *
 * These are the kinds of business the platform offers to build, and they are
 * fixed: the model may not rename, replace or extend them. That is the whole
 * point of the distinction this file exists to enforce —
 *
 *   platform category  — one of ten, chosen by the merchant, fixed forever
 *   store categories   — the catalogue inside one shop, generated per store
 *
 * A perfume house and a Korean skincare brand are both `beauty`, and their
 * generated catalogues share nothing. Conflating the two layers is what turns a
 * store builder into a template picker.
 *
 * Lives in the contract package because both apps need it and neither owns it:
 * the API validates against these ids and puts the name in the prompt, the web
 * app renders the cards. One source, no drift.
 */
export interface StoreCategory {
  readonly id: StoreCategoryId;
  readonly name: string;
  /**
   * Arabic display strings, beside the English rather than in the web app's
   * dictionary. The category *is* contract data — the id, the icon and the
   * prompt seeds all live here — so splitting only its wording into another
   * package would put one concept in two places and let them drift.
   */
  readonly nameAr: string;
  /** One line, shown under the name on the selection card. */
  readonly description: string;
  readonly descriptionAr: string;
  /** A single glyph. Not an icon library — the cards must render anywhere. */
  readonly icon: string;
  /**
   * Starting points, shown when this category is chosen.
   *
   * Examples, never templates: pressing one fills the prompt box and the model
   * still does the interpreting. They exist because a merchant staring at an
   * empty textarea has to invent the shape of a good prompt before they have
   * seen one work.
   */
  readonly examples: readonly string[];
  readonly examplesAr: readonly string[];
}

export const STORE_CATEGORY_IDS = [
  "fashion",
  "beauty",
  "fragrance",
  "food",
  "electronics",
  "home",
  "jewellery",
  "sports",
  "kids",
  "automotive",
] as const;

export type StoreCategoryId = (typeof STORE_CATEGORY_IDS)[number];

export const STORE_CATEGORIES: readonly StoreCategory[] = [
  {
    id: "fashion",
    name: "Fashion & Clothing",
    nameAr: "الأزياء والملابس",
    description: "Apparel, modest fashion, streetwear and footwear.",
    descriptionAr: "ملابس وأزياء محتشمة وستريت وير وأحذية.",
    icon: "\u25C8",
    examples: [
      "Create a premium modest fashion store for women in Dubai.",
      "Create a streetwear brand for Gen Z customers in the US.",
      "Create a Pakistani traditional clothing store for wedding season.",
    ],
    examplesAr: [
      "أنشئ متجر أزياء محتشمة راقٍ للنساء في دبي.",
      "أنشئ علامة ستريت وير لجيل زد في الولايات المتحدة.",
      "أنشئ متجر ملابس باكستانية تقليدية لموسم الأعراس.",
    ],
  },
  {
    id: "beauty",
    name: "Beauty & Skincare",
    nameAr: "الجمال والعناية بالبشرة",
    description: "Skincare, cosmetics, haircare and personal care.",
    descriptionAr: "عناية بالبشرة ومستحضرات تجميل وعناية بالشعر.",
    icon: "\u274B",
    examples: [
      "Create a premium organic skincare store for women in Dubai.",
      "Create a Korean skincare store for teenagers in the UK.",
      "Create a natural skincare brand focused on sensitive skin.",
    ],
    examplesAr: [
      "أنشئ متجر عناية عضوية بالبشرة للنساء في دبي.",
      "أنشئ متجر عناية كورية بالبشرة للمراهقين في بريطانيا.",
      "أنشئ علامة عناية طبيعية للبشرة الحساسة.",
    ],
  },
  {
    id: "fragrance",
    name: "Perfume & Fragrance",
    nameAr: "العطور والبخور",
    description: "Oud, attar, perfume, bukhoor and home fragrance.",
    descriptionAr: "عود وعطور ودهن عود وبخور ومعطرات المنزل.",
    icon: "\u2726",
    examples: [
      "Create a luxury Emirati perfume store for UAE customers.",
      "Create a minimalist European fragrance house for unisex perfumes.",
      "Create an artisan bukhoor and incense brand for Saudi customers.",
    ],
    examplesAr: [
      "أنشئ متجر عطور إماراتي فاخر لعملاء الإمارات.",
      "أنشئ دار عطور أوروبية بسيطة للعطور المشتركة.",
      "أنشئ علامة بخور وعود حرفية لعملاء السعودية.",
    ],
  },
  {
    id: "food",
    name: "Food & Beverages",
    nameAr: "الأطعمة والمشروبات",
    description: "Coffee, tea, sweets, dates and gourmet food.",
    descriptionAr: "قهوة وشاي وحلويات وتمور وأطعمة فاخرة.",
    icon: "\u25D0",
    examples: [
      "Create a premium specialty coffee store in Dubai.",
      "Create a specialty coffee brand for young professionals in London.",
      "Create a gourmet dates and chocolate brand for Saudi customers.",
    ],
    examplesAr: [
      "أنشئ متجر قهوة مختصة راقٍ في دبي.",
      "أنشئ علامة قهوة مختصة للمهنيين الشباب في لندن.",
      "أنشئ متجر تمور وشوكولاتة فاخرة لعملاء السعودية.",
    ],
  },
  {
    id: "electronics",
    name: "Electronics & Gadgets",
    nameAr: "الإلكترونيات والأجهزة",
    description: "Devices, audio, gaming and smart home.",
    descriptionAr: "أجهزة وصوتيات وألعاب ومنزل ذكي.",
    icon: "\u25E7",
    examples: [
      "Create a premium accessories store for Apple users.",
      "Create an affordable gaming accessories store for students in the US.",
      "Create a smart-home electronics store for UAE customers.",
    ],
    examplesAr: [
      "أنشئ متجر إكسسوارات راقٍ لمستخدمي آبل.",
      "أنشئ متجر إكسسوارات ألعاب بأسعار مناسبة للطلاب في أمريكا.",
      "أنشئ متجر إلكترونيات منزل ذكي لعملاء الإمارات.",
    ],
  },
  {
    id: "home",
    name: "Home & Furniture",
    nameAr: "المنزل والأثاث",
    description: "Furniture, decor, lighting and kitchen.",
    descriptionAr: "أثاث وديكور وإضاءة ومستلزمات مطبخ.",
    icon: "\u2302",
    examples: [
      "Create a minimalist Scandinavian furniture store for apartments in Berlin.",
      "Create a luxury interior furniture house for Dubai villas.",
      "Create a home decor store for young couples.",
    ],
    examplesAr: [
      "أنشئ متجر أثاث إسكندنافي بسيط لشقق برلين.",
      "أنشئ دار أثاث داخلي فاخر لفلل دبي.",
      "أنشئ متجر ديكور منزلي للأزواج الشباب.",
    ],
  },
  {
    id: "jewellery",
    name: "Jewelry & Accessories",
    nameAr: "المجوهرات والإكسسوارات",
    description: "Jewellery, watches, bags and eyewear.",
    descriptionAr: "مجوهرات وساعات وحقائب ونظارات.",
    icon: "\u25C7",
    examples: [
      "Create a luxury gold jewellery house for wedding season in Riyadh.",
      "Create a minimalist everyday jewellery brand for women.",
      "Create a handmade leather accessories store.",
    ],
    examplesAr: [
      "أنشئ دار مجوهرات ذهبية فاخرة لموسم الأعراس في الرياض.",
      "أنشئ علامة مجوهرات يومية بسيطة للنساء.",
      "أنشئ متجر إكسسوارات جلدية مصنوعة يدويًا.",
    ],
  },
  {
    id: "sports",
    name: "Sports & Fitness",
    nameAr: "الرياضة واللياقة",
    description: "Equipment, athletic wear and outdoor gear.",
    descriptionAr: "معدات وملابس رياضية وعتاد للأنشطة الخارجية.",
    icon: "\u25B2",
    examples: [
      "Create a premium home gym equipment store.",
      "Create a running and outdoor gear store for trail runners in the UK.",
      "Create a fitness accessories store targeting beginners.",
    ],
    examplesAr: [
      "أنشئ متجر معدات رياضية منزلية راقٍ.",
      "أنشئ متجر عتاد جري وأنشطة خارجية لعدّائي المسارات في بريطانيا.",
      "أنشئ متجر إكسسوارات لياقة للمبتدئين.",
    ],
  },
  {
    id: "kids",
    name: "Kids & Toys",
    nameAr: "الأطفال والألعاب",
    description: "Toys, games, learning and children's essentials.",
    descriptionAr: "ألعاب وأنشطة تعليمية ومستلزمات الأطفال.",
    icon: "\u2739",
    examples: [
      "Create an educational wooden toy store for toddlers.",
      "Create a children's toy store for families in Dubai.",
      "Create a STEM learning kits brand for ages 6 to 12.",
    ],
    examplesAr: [
      "أنشئ متجر ألعاب خشبية تعليمية للأطفال الصغار.",
      "أنشئ متجر ألعاب أطفال للعائلات في دبي.",
      "أنشئ علامة حقائب تعلّم علمية لأعمار ٦ إلى ١٢.",
    ],
  },
  {
    id: "automotive",
    name: "Automotive",
    nameAr: "السيارات",
    description: "Car care, accessories, parts and detailing.",
    descriptionAr: "العناية بالسيارة وإكسسوارات وقطع غيار وتلميع.",
    icon: "\u25C6",
    examples: [
      "Create a premium car accessories store for UAE drivers.",
      "Create a car detailing and care products brand in Dubai.",
      "Create an off-road 4x4 parts and gear store.",
    ],
    examplesAr: [
      "أنشئ متجر إكسسوارات سيارات راقٍ لسائقي الإمارات.",
      "أنشئ علامة تلميع وعناية بالسيارات في دبي.",
      "أنشئ متجر قطع وعتاد للدفع الرباعي والطرق الوعرة.",
    ],
  },
];

/** Lookup by id. Returns undefined for an id outside the ten. */
export function storeCategoryById(id: string): StoreCategory | undefined {
  return STORE_CATEGORIES.find((c) => c.id === id);
}
