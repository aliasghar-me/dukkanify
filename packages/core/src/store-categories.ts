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
  "food",
  "wellness",
  "electronics",
  "home",
  "jewellery",
  "sports",
  "gifts",
  "services",
] as const;

export type StoreCategoryId = (typeof STORE_CATEGORY_IDS)[number];

export const STORE_CATEGORIES: readonly StoreCategory[] = [
  {
    id: "fashion",
    name: "Fashion & Clothing",
    description: "Apparel, modest fashion, streetwear and footwear.",
    icon: "◈",
    examples: [
      "Create a premium modest fashion store for women in Dubai.",
      "Create a streetwear brand for Gen Z customers in the US.",
      "Create an affordable Pakistani men's clothing store.",
    ],
  },
  {
    id: "beauty",
    name: "Beauty & Personal Care",
    description: "Perfume, oud, skincare, cosmetics and haircare.",
    icon: "✦",
    examples: [
      "Create a luxury Emirati perfume store for UAE customers.",
      "Create a Korean skincare store for teenagers in the UK.",
      "Create a natural skincare brand focused on sensitive skin.",
    ],
  },
  {
    id: "food",
    name: "Food & Beverage",
    description: "Coffee, tea, sweets, dates and gourmet food.",
    icon: "◐",
    examples: [
      "Create a premium specialty coffee store in Dubai.",
      "Create an organic tea brand for customers in the UK.",
      "Create a gourmet dates and gift store for Saudi customers.",
    ],
  },
  {
    id: "wellness",
    name: "Health & Wellness",
    description: "Supplements, self-care and healthy living.",
    icon: "❋",
    examples: [
      "Create a premium wellness products store for UAE customers.",
      "Create a yoga and mindfulness products store.",
      "Create a natural wellness brand targeting professionals.",
    ],
  },
  {
    id: "electronics",
    name: "Electronics & Technology",
    description: "Devices, accessories, gaming and smart home.",
    icon: "◧",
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
    icon: "⌂",
    examples: [
      "Create a luxury interior furniture store for Dubai.",
      "Create a minimalist Scandinavian furniture store.",
      "Create a home decor store for young couples.",
    ],
  },
  {
    id: "jewellery",
    name: "Jewelry & Accessories",
    description: "Jewellery, watches, bags and eyewear.",
    icon: "◇",
    examples: [
      "Create a luxury gold jewellery store for UAE customers.",
      "Create a minimalist jewellery brand for women.",
      "Create a handmade accessories store.",
    ],
  },
  {
    id: "sports",
    name: "Sports & Fitness",
    description: "Equipment, athletic wear and outdoor gear.",
    icon: "▲",
    examples: [
      "Create a premium gym equipment store.",
      "Create a running gear store for athletes.",
      "Create a fitness accessories store targeting beginners.",
    ],
  },
  {
    id: "gifts",
    name: "Gifts & Lifestyle",
    description: "Corporate gifting, occasions and personalised goods.",
    icon: "❖",
    examples: [
      "Create a luxury corporate gifting store in Dubai.",
      "Create a premium birthday gift store.",
      "Create a personalised wedding gifts store.",
    ],
  },
  {
    id: "services",
    name: "Services & Local Business",
    description: "Barbers, salons, repairs and local professionals.",
    icon: "✧",
    examples: [
      "Create a premium men's barber shop in Lahore.",
      "Create a luxury car detailing service in Dubai.",
      "Create a home cleaning service for families in Islamabad.",
    ],
  },
];

/** Lookup by id. Returns undefined for an id outside the ten. */
export function storeCategoryById(id: string): StoreCategory | undefined {
  return STORE_CATEGORIES.find((c) => c.id === id);
}
