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
  /** One line, shown under the name on the selection card. */
  readonly description: string;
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
    description: "Apparel, modest fashion, streetwear and footwear.",
    icon: "\u25C8",
    examples: [
      "Create a premium modest fashion store for women in Dubai.",
      "Create a streetwear brand for Gen Z customers in the US.",
      "Create a Pakistani traditional clothing store for wedding season.",
    ],
  },
  {
    id: "beauty",
    name: "Beauty & Skincare",
    description: "Skincare, cosmetics, haircare and personal care.",
    icon: "\u274B",
    examples: [
      "Create a premium organic skincare store for women in Dubai.",
      "Create a Korean skincare store for teenagers in the UK.",
      "Create a natural skincare brand focused on sensitive skin.",
    ],
  },
  {
    id: "fragrance",
    name: "Perfume & Fragrance",
    description: "Oud, attar, perfume, bukhoor and home fragrance.",
    icon: "\u2726",
    examples: [
      "Create a luxury Emirati perfume store for UAE customers.",
      "Create a minimalist European fragrance house for unisex perfumes.",
      "Create an artisan bukhoor and incense brand for Saudi customers.",
    ],
  },
  {
    id: "food",
    name: "Food & Beverages",
    description: "Coffee, tea, sweets, dates and gourmet food.",
    icon: "\u25D0",
    examples: [
      "Create a premium specialty coffee store in Dubai.",
      "Create a specialty coffee brand for young professionals in London.",
      "Create a gourmet dates and chocolate brand for Saudi customers.",
    ],
  },
  {
    id: "electronics",
    name: "Electronics & Gadgets",
    description: "Devices, audio, gaming and smart home.",
    icon: "\u25E7",
    examples: [
      "Create a premium accessories store for Apple users.",
      "Create an affordable gaming accessories store for students in the US.",
      "Create a smart-home electronics store for UAE customers.",
    ],
  },
  {
    id: "home",
    name: "Home & Furniture",
    description: "Furniture, decor, lighting and kitchen.",
    icon: "\u2302",
    examples: [
      "Create a minimalist Scandinavian furniture store for apartments in Berlin.",
      "Create a luxury interior furniture house for Dubai villas.",
      "Create a home decor store for young couples.",
    ],
  },
  {
    id: "jewellery",
    name: "Jewelry & Accessories",
    description: "Jewellery, watches, bags and eyewear.",
    icon: "\u25C7",
    examples: [
      "Create a luxury gold jewellery house for wedding season in Riyadh.",
      "Create a minimalist everyday jewellery brand for women.",
      "Create a handmade leather accessories store.",
    ],
  },
  {
    id: "sports",
    name: "Sports & Fitness",
    description: "Equipment, athletic wear and outdoor gear.",
    icon: "\u25B2",
    examples: [
      "Create a premium home gym equipment store.",
      "Create a running and outdoor gear store for trail runners in the UK.",
      "Create a fitness accessories store targeting beginners.",
    ],
  },
  {
    id: "kids",
    name: "Kids & Toys",
    description: "Toys, games, learning and children's essentials.",
    icon: "\u2739",
    examples: [
      "Create an educational wooden toy store for toddlers.",
      "Create a children's toy store for families in Dubai.",
      "Create a STEM learning kits brand for ages 6 to 12.",
    ],
  },
  {
    id: "automotive",
    name: "Automotive",
    description: "Car care, accessories, parts and detailing.",
    icon: "\u25C6",
    examples: [
      "Create a premium car accessories store for UAE drivers.",
      "Create a car detailing and care products brand in Dubai.",
      "Create an off-road 4x4 parts and gear store.",
    ],
  },
];

/** Lookup by id. Returns undefined for an id outside the ten. */
export function storeCategoryById(id: string): StoreCategory | undefined {
  return STORE_CATEGORIES.find((c) => c.id === id);
}
