// The product catalogue as the Dielines pages show it: groups, their products, and the
// picture of each product (rendered from the 3D editor into public/products/<id>.webp).
import { BOX_TYPES, BoxType, BoxTypeId, CATEGORIES, CategoryId } from "@/lib/boxTypes";

export type Category = { id: CategoryId; label: string; ids: readonly BoxTypeId[] };

/** One line on what each group is for, shown on its card. */
const BLURBS: Partial<Record<CategoryId, string>> = {
  product: "Folding cartons for retail products: tuck ends, auto-lock bottoms, seal ends",
  retail: "Window boxes, hang tabs, counter displays and blister cards",
  shipping: "Mailers, shipping cartons, trays and envelopes",
  food: "Pizza, cake, bakery, take-out, popcorn, gable and wine boxes",
  bags: "Paper shopping bags with rope, flat or die-cut handles",
  cups: "Coffee cups, cold cups, sleeves, tubs and buckets",
  pouches: "Stand-up pouches, flat pouches, sachets and chips bags",
  cans: "Drink cans, food cans and round tins",
  gift: "Rigid two-piece, shoulder, flip-top, drawer, sleeve and pillow boxes",
  shapes: "Triangle, hexagon, octagon and pyramid boxes, paper tubes",
  supplements: "Capsule bottles, protein tubs, tablet tubes and their boxes",
  apparel: "T-shirts, polos, hoodies and tote bags",
  bottles: "Water, wine, whiskey, sauce, dropper, pump, spray and pill bottles, jars",
};

export const categories = (): (Category & { blurb: string; items: BoxType[] })[] =>
  CATEGORIES.map((c) => ({
    ...c,
    blurb: BLURBS[c.id] ?? "",
    items: c.ids.map((id) => BOX_TYPES.find((b) => b.id === id)).filter((b): b is BoxType => !!b),
  }));

export const findCategory = (id: string) => categories().find((c) => c.id === id);

/** Where a product's picture is served. */
export const productImage = (id: BoxTypeId) => `/products/${id}.webp`;
