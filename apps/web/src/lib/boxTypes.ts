import type { BottleShapeId, SquareBottleId } from "./bottle";
import type { GarmentId } from "./garment";

// Box types the editor can build. All sizes are in millimetres.
// width = front face width, depth = side face width, height = front face height.

export type FaceId = "front" | "back" | "left" | "right" | "top" | "bottom";

export const FACES: { id: FaceId; label: string }[] = [
  { id: "front", label: "Front" },
  { id: "back", label: "Back" },
  { id: "left", label: "Left side" },
  { id: "right", label: "Right side" },
  { id: "top", label: "Top (lid)" },
  { id: "bottom", label: "Bottom" },
];

export type BoxTypeId =
  | "tuck"
  | "straight"
  | "autolock"
  | "snaplock"
  | "window"
  | "mailer"
  | "pizza"
  | "cake"
  | "square"
  | "twopiece"
  | "drawer"
  | "display"
  | "gable"
  | "pillow"
  | "hexagon"
  | "bakery"
  | "rsc"
  | "fullflap"
  | "opentop"
  | "foodtray"
  | "locktray"
  | "envelope"
  | "blistercard"
  | "takeout"
  | "gablewin"
  | "sleeve"
  | "sealend"
  | "hangtab"
  | "triangle"
  | "pentagon"
  | "octagon"
  | "tube"
  | "cup"
  | "tub"
  | "cupsleeve"
  | "clamshell"
  | "fliptop"
  | "tissue"
  | "popcorn"
  | "pyramid"
  | "wine"
  | "bag"
  | "bagflat"
  | "bagdie"
  | "baggrocery"
  | "drinkcan"
  | "tin"
  | "standup"
  | "flatpouch"
  | "sachet"
  | "pillowpouch"
  | "cuplid"
  | "coldcup"
  | "bucket"
  | "shoulder"
  | "can"
  | "jar"
  | "bottle"
  | "water"
  | "winebottle"
  | "beer"
  | "dropper"
  | "pump"
  | "spray"
  | "shampoo"
  | "sauce"
  | "perfume"
  | "whiskey"
  | "jug"
  | "squeeze"
  | "supplement"
  | "protein"
  | "efftube"
  | "medbottle"
  | "supbox"
  | "tshirt"
  | "polo"
  | "longsleeve"
  | "hoodie"
  | "tote";

/** Which 3D model draws the box */
export type ModelKind =
  | "lidded"
  | "mailer"
  | "drawer"
  | "bottle"
  | "pillow"
  | "gable"
  | "polygon"
  | "twopiece"
  | "display"
  | "tray"
  | "sleeve"
  | "tube"
  | "cup"
  | "bag"
  | "shoulder"
  | "can"
  | "jar"
  | "hinged"
  | "taper"
  | "pouch"
  | "drinkcan"
  | "tin"
  | "squarebottle"
  | "squeeze"
  | "garment"
  | "envelope"
  | "blister"
  | "takeout";

type SizeKey = "width" | "depth" | "height";

export type BoxType = {
  id: BoxTypeId;
  name: string;
  description: string;
  defaults: { width: number; depth: number; height: number };
  // Length of the tuck flap as a share of depth (0 = no flap)
  tuckRatio: number;
  model: ModelKind;
  /** Word for opening it in the UI */
  openLabel: string;
  /** false = nothing opens (pillow, gable) — the open button is hidden */
  opens?: boolean;
  /** Front panel has a see-through window */
  window?: boolean;
  /** Mailer-style lids: lid front flap height as a share of the wall height (default 1) */
  lidFlapRatio?: number;
  /** Lid has a see-through window */
  lidWindow?: boolean;
  /** Default board thickness in mm (default 0.4 folding card) */
  boardMm?: number;
  /** Polygon boxes: number of sides */
  sides?: number;
  /** Tuck box with a euro hang tab on the back (lid hinges at the front) */
  hangTab?: boolean;
  /** Cup model: show only the printed sleeve on a plain cup */
  sleeveOnly?: boolean;
  /** Cup model: press-on paper lid (tub), plastic sip lid (hot cup) or clear dome lid + straw (cold cup) */
  cupLid?: "tub" | "sip" | "dome";
  /** Bag model: handle style */
  bagStyle?: "rope" | "flat" | "diecut" | "none";
  /** Pouch model: which pouch */
  pouch?: "standup" | "flat" | "sachet" | "pillow";
  /** Bottle model: which bottle shape (lib/bottle.ts) */
  bottle?: BottleShapeId;
  /** Square bottle model: whiskey or milk jug */
  squareBottle?: SquareBottleId;
  /** Garment model: which garment */
  garment?: GarmentId;
  /** Starting body colour when this type is picked (bottles) */
  bodyColor?: string;
  /** Lidded model: oval tissue opening in the top */
  tissue?: boolean;
  /** Hinged model: share of the height that is lid */
  lidShare?: number;
  /** Taper model: flared open top, or walls meeting at a point */
  taper?: "popcorn" | "pyramid";
  /** Rename the size fields for shapes that aren't boxes */
  sizeLabels?: Partial<Record<SizeKey, string>>;
  /** Size fields the person doesn't set */
  hideSizes?: SizeKey[];
  /** Depth follows width (hexagon: depth = width × this) */
  depthFromWidth?: number;
  /** Artwork slots; boxes use all six FACES */
  faces?: { id: FaceId; label: string }[];
  /** false = no paperboard choice (plastic, glass…) */
  usesBoard?: boolean;
  /** "Box", "Bottle"… used in labels like "Bottle colour" */
  noun?: string;
  /** Packaging family on the Mockups page */
  family?: "box" | "bottle";
};

/** n-sided tuck box preset: width is corner to corner, depth follows it. */
function polygonBox(id: BoxTypeId, name: string, description: string, n: number, width: number, height: number): BoxType {
  // depth = the box's front-to-back size, used to scale the 3D view
  const k = n % 2 ? (1 + Math.cos(Math.PI / n)) / 2 : Math.cos(Math.PI / n);
  return {
    id,
    name,
    description,
    defaults: { width, depth: Math.round(width * k * 10) / 10, height },
    tuckRatio: 0.35,
    model: "polygon",
    sides: n,
    openLabel: "Open the lid",
    sizeLabels: { width: "Width (corner to corner)" },
    hideSizes: ["depth"],
    depthFromWidth: k,
  };
}

const BAG_FACES: BoxType["faces"] = [
  { id: "front", label: "Front" },
  { id: "back", label: "Back" },
  { id: "left", label: "Left gusset" },
  { id: "right", label: "Right gusset" },
];

/** Paper bag preset (all share the SOS bag builder; only the handle differs). */
function paperBag(id: BoxTypeId, name: string, description: string, bagStyle: NonNullable<BoxType["bagStyle"]>, defaults: BoxType["defaults"]): BoxType {
  return { id, name, description, defaults, tuckRatio: 0, model: "bag", bagStyle, openLabel: "", opens: false, sizeLabels: { depth: "Gusset (side)" }, faces: BAG_FACES, noun: "Bag", boardMm: 0.2 };
}

/** Pouch preset: film, no board; width × height flat, depth = bottom gusset (stand-up only). */
function pouchType(id: BoxTypeId, name: string, description: string, pouch: NonNullable<BoxType["pouch"]>, defaults: BoxType["defaults"]): BoxType {
  return {
    id,
    name,
    description,
    defaults,
    tuckRatio: 0,
    model: "pouch",
    pouch,
    openLabel: "",
    opens: false,
    sizeLabels: pouch === "standup" ? { depth: "Bottom gusset" } : {},
    hideSizes: pouch === "standup" ? [] : ["depth"],
    faces: [{ id: "front", label: "Front" }, { id: "back", label: "Back" }, ...(pouch === "standup" ? [{ id: "bottom" as FaceId, label: "Bottom gusset" }] : [])],
    usesBoard: false,
    noun: pouch === "sachet" ? "Sachet" : "Pouch",
    family: "bottle",
  };
}

/** Paper cup preset: width = top diameter, depth = bottom diameter. */
function cupType(id: BoxTypeId, name: string, description: string, defaults: BoxType["defaults"], cupLid?: BoxType["cupLid"]): BoxType {
  return {
    id,
    name,
    description,
    defaults,
    tuckRatio: 0,
    model: "cup",
    cupLid,
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Top diameter", depth: "Bottom diameter" },
    faces: [
      { id: "front", label: "Cup wall (wraps around)" },
      { id: "bottom", label: "Bottom" },
    ],
    noun: "Cup",
  };
}

/** Sleeve tip to sleeve tip as a share of the chest width (matches GARMENT_SPAN in lib/garment.ts). */
const GARMENT_SPAN_HINT = 1.6;

/** Garment preset: width = chest (or bag) width, height = length; depth follows the width (sleeve span). */
function garmentType(
  id: BoxTypeId,
  name: string,
  description: string,
  garment: GarmentId,
  defaults: { width: number; height: number },
  span: number,
  bodyColor: string,
  labels: Partial<Record<SizeKey, string>> = { width: "Chest width (laid flat)", height: "Body length" }
): BoxType {
  return {
    id,
    name,
    description,
    defaults: { width: defaults.width, depth: Math.round(defaults.width * span), height: defaults.height },
    tuckRatio: 0,
    model: "garment",
    garment,
    bodyColor,
    openLabel: "",
    opens: false,
    sizeLabels: labels,
    hideSizes: ["depth"],
    depthFromWidth: span,
    faces: [
      { id: "front", label: "Front (whole panel)" },
      { id: "back", label: "Back (whole panel)" },
    ],
    usesBoard: false,
    noun: garment === "tote" ? "Bag" : "Shirt",
  };
}

/** Turned bottle preset: width = diameter, height = total height; the closure follows the shape. */
function bottleType(
  id: BoxTypeId,
  name: string,
  description: string,
  bottle: BottleShapeId,
  defaults: { width: number; height: number },
  bodyColor: string,
  open: { label: string } | null,
  capTop: string | null,
  neckLabel = false
): BoxType {
  return {
    id,
    name,
    description,
    defaults: { width: defaults.width, depth: defaults.width, height: defaults.height },
    tuckRatio: 0,
    model: "bottle",
    bottle,
    bodyColor,
    openLabel: open?.label ?? "",
    opens: !!open,
    sizeLabels: { width: "Diameter", height: "Total height" },
    hideSizes: ["depth"],
    depthFromWidth: 1,
    faces: [
      { id: "front", label: "Label (wraps around)" },
      ...(neckLabel ? [{ id: "back" as FaceId, label: "Neck label" }] : []),
      ...(capTop ? [{ id: "top" as FaceId, label: capTop }] : []),
    ],
    usesBoard: false,
    noun: "Bottle",
    family: "bottle",
  };
}

export const BOX_TYPES: BoxType[] = [
  {
    id: "tuck",
    name: "Reverse tuck end",
    description: "Tall product box for cosmetics, medicine, tea",
    defaults: { width: 70, depth: 40, height: 140 },
    tuckRatio: 0.35,
    model: "lidded",
    openLabel: "Open the box",
  },
  {
    id: "straight",
    name: "Straight tuck end",
    description: "Both ends close from the back — clean front panel",
    defaults: { width: 60, depth: 60, height: 150 },
    tuckRatio: 0.35,
    model: "lidded",
    openLabel: "Open the box",
  },
  {
    id: "autolock",
    name: "Auto-lock bottom",
    description: "Bottom locks itself — heavier items, jars, bottles",
    defaults: { width: 80, depth: 80, height: 160 },
    tuckRatio: 0.35,
    model: "lidded",
    openLabel: "Open the box",
  },
  {
    id: "snaplock",
    name: "Snap-lock bottom",
    description: "1-2-3 lock bottom, no glue — cosmetics, food, gifts",
    defaults: { width: 75, depth: 75, height: 150 },
    tuckRatio: 0.35,
    model: "lidded",
    openLabel: "Open the box",
  },
  {
    id: "window",
    name: "Window box",
    description: "See-through window on the front — bakery, toys, soap",
    defaults: { width: 90, depth: 50, height: 130 },
    tuckRatio: 0.35,
    model: "lidded",
    openLabel: "Open the box",
    window: true,
  },
  {
    id: "mailer",
    name: "Mailer box",
    description: "Flat shipping box for e-commerce orders",
    defaults: { width: 240, depth: 180, height: 70 },
    tuckRatio: 0.55,
    model: "mailer",
    openLabel: "Open the box",
    boardMm: 1.5,
  },
  {
    id: "pizza",
    name: "Pizza box",
    description: "Flat corrugated box with steam vents — pizza, food delivery",
    defaults: { width: 300, depth: 300, height: 40 },
    tuckRatio: 0.55,
    model: "mailer",
    openLabel: "Open the box",
    boardMm: 1.5,
  },
  {
    id: "cake",
    name: "Cake box",
    description: "Bakery box with a window in the lid — cakes, pastries",
    defaults: { width: 200, depth: 200, height: 100 },
    tuckRatio: 0,
    model: "mailer",
    openLabel: "Open the box",
    lidFlapRatio: 0.45,
    lidWindow: true,
    boardMm: 0.6,
  },
  {
    id: "twopiece",
    name: "Two-piece box",
    description: "Separate lid and base — gifts, shoes, premium sets",
    defaults: { width: 160, depth: 120, height: 70 },
    tuckRatio: 0,
    model: "twopiece",
    openLabel: "Lift the lid",
    faces: [
      { id: "top", label: "Lid top" },
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
      { id: "left", label: "Left side" },
      { id: "right", label: "Right side" },
      { id: "bottom", label: "Bottom" },
    ],
  },
  {
    id: "display",
    name: "Counter display",
    description: "Open shelf box with a header card — shop counters",
    // height = back wall (header) height; the front lip is 35 % of it
    defaults: { width: 220, depth: 150, height: 200 },
    tuckRatio: 0,
    model: "display",
    openLabel: "",
    opens: false,
    sizeLabels: { height: "Back height" },
    faces: [
      { id: "back", label: "Header (back)" },
      { id: "front", label: "Front lip" },
      { id: "left", label: "Left side" },
      { id: "right", label: "Right side" },
      { id: "bottom", label: "Bottom" },
    ],
    boardMm: 1.5,
  },
  {
    id: "square",
    name: "Square gift box",
    description: "Cube box for gifts, candles, mugs",
    defaults: { width: 100, depth: 100, height: 100 },
    tuckRatio: 0.3,
    model: "lidded",
    openLabel: "Open the box",
  },
  {
    id: "drawer",
    name: "Drawer box",
    description: "Tray slides out of a sleeve — sweets, jewellery, gifts",
    defaults: { width: 160, depth: 110, height: 50 },
    tuckRatio: 0,
    model: "drawer",
    openLabel: "Slide the drawer",
  },
  {
    id: "gable",
    name: "Gable box",
    description: "Carry box with a handle — food, cakes, gifts",
    defaults: { width: 150, depth: 90, height: 110 },
    tuckRatio: 0,
    model: "gable",
    openLabel: "",
    opens: false,
    faces: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
      { id: "left", label: "Left side" },
      { id: "right", label: "Right side" },
      { id: "top", label: "Roof and handle" },
      { id: "bottom", label: "Bottom" },
    ],
  },
  {
    id: "gablewin",
    name: "Gable box with window",
    description: "Carry box with a handle and a see-through front — cupcakes, cookies, toys",
    defaults: { width: 160, depth: 100, height: 120 },
    tuckRatio: 0,
    model: "gable",
    window: true,
    openLabel: "",
    opens: false,
    faces: [
      { id: "front", label: "Front (around the window)" },
      { id: "back", label: "Back" },
      { id: "left", label: "Left side" },
      { id: "right", label: "Right side" },
      { id: "top", label: "Roof and handle" },
      { id: "bottom", label: "Bottom" },
    ],
  },
  {
    id: "pillow",
    name: "Pillow box",
    description: "Curved ends, no glue at the ends — favours, jewellery",
    // width = panel width, depth = thickness in the middle, height = length end to end
    defaults: { width: 90, depth: 30, height: 160 },
    tuckRatio: 0,
    model: "pillow",
    openLabel: "",
    opens: false,
    sizeLabels: { depth: "Thickness", height: "Length" },
    faces: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
    ],
  },
  {
    id: "hexagon",
    name: "Hexagon box",
    description: "Six-sided tuck box — candles, tea, premium gifts",
    // width = corner to corner; depth (flat to flat) follows the width
    defaults: { width: 90, depth: 78, height: 120 },
    tuckRatio: 0.35,
    model: "polygon",
    sides: 6,
    openLabel: "Open the lid",
    sizeLabels: { width: "Width (corner to corner)" },
    hideSizes: ["depth"],
    depthFromWidth: Math.sqrt(3) / 2,
  },
  polygonBox("triangle", "Triangle box", "Three-sided tuck box — chocolate bars, gifts, tea", 3, 80, 180),
  polygonBox("pentagon", "Pentagon box", "Five-sided tuck box — sweets, jewellery, gifts", 5, 100, 100),
  polygonBox("octagon", "Octagon box", "Eight-sided tuck box — candles, cakes, premium gifts", 8, 110, 120),
  {
    id: "rsc",
    name: "Shipping carton (RSC)",
    description: "Standard corrugated carton, flaps meet in the middle — FEFCO 0201",
    defaults: { width: 300, depth: 200, height: 200 },
    tuckRatio: 0,
    model: "lidded",
    openLabel: "Open the flaps",
    boardMm: 3,
  },
  {
    id: "fullflap",
    name: "Full overlap carton",
    description: "Outer flaps cover the whole top — heavy items — FEFCO 0203",
    defaults: { width: 300, depth: 200, height: 200 },
    tuckRatio: 0,
    model: "lidded",
    openLabel: "Open the flaps",
    boardMm: 3,
  },
  {
    id: "opentop",
    name: "Open-top carton",
    description: "Slotted box with no top flaps — shelf-ready trays — FEFCO 0200",
    defaults: { width: 300, depth: 200, height: 150 },
    tuckRatio: 0,
    model: "tray",
    openLabel: "",
    opens: false,
    boardMm: 3,
  },
  {
    id: "foodtray",
    name: "Food tray",
    description: "Open tray with glued corners — takeaway, fruit, bakery",
    defaults: { width: 180, depth: 120, height: 45 },
    tuckRatio: 0,
    model: "tray",
    openLabel: "",
    opens: false,
    boardMm: 0.6,
  },
  {
    id: "locktray",
    name: "Lock-corner tray",
    description: "Glueless tray — corner flaps and locking tabs, ships flat",
    defaults: { width: 220, depth: 160, height: 60 },
    tuckRatio: 0,
    model: "tray",
    openLabel: "",
    opens: false,
    boardMm: 0.8,
  },
  {
    id: "envelope",
    name: "Envelope",
    description: "Paper envelope with side flaps and a closing flap — DL, C5, cards",
    defaults: { width: 220, depth: 2, height: 110 },
    tuckRatio: 0,
    model: "envelope",
    openLabel: "Open the flap",
    hideSizes: ["depth"],
    faces: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back flap" },
      { id: "top", label: "Closing flap" },
    ],
    noun: "Envelope",
    boardMm: 0.15,
  },
  {
    id: "blistercard",
    name: "Blister card",
    description: "Folded card with a clear blister and euro hang hole — toys, batteries, tools",
    defaults: { width: 120, depth: 25, height: 180 },
    tuckRatio: 0,
    model: "blister",
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Card width", height: "Card height", depth: "Blister depth" },
    faces: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
    ],
    noun: "Card",
    boardMm: 0.5,
  },
  {
    id: "takeout",
    name: "Chinese takeout box",
    description: "Flared pail with fold-over flaps, a tab lock and a wire handle — noodles, rice",
    defaults: { width: 110, depth: 90, height: 95 },
    tuckRatio: 0,
    model: "takeout",
    openLabel: "Open the flaps",
    sizeLabels: { width: "Top width", depth: "Top depth" },
    faces: [
      { id: "front", label: "Front + flap" },
      { id: "back", label: "Back + flap" },
      { id: "left", label: "Left side" },
      { id: "right", label: "Right side" },
      { id: "bottom", label: "Bottom" },
    ],
    boardMm: 0.45,
  },
  {
    id: "bakery",
    name: "Bakery box",
    description: "Lid with a short front flap, no window — pastries, sweets",
    defaults: { width: 200, depth: 200, height: 80 },
    tuckRatio: 0,
    model: "mailer",
    openLabel: "Open the box",
    lidFlapRatio: 0.45,
    boardMm: 0.6,
  },
  {
    id: "sealend",
    name: "Seal end carton",
    description: "Glued ends, no tucks — cereal, tissue, dry food",
    defaults: { width: 190, depth: 60, height: 280 },
    tuckRatio: 0,
    model: "lidded",
    openLabel: "Open the top",
  },
  {
    id: "hangtab",
    name: "Hanging tab box",
    description: "Tuck box with a euro hole for shop pegs — chargers, cosmetics",
    defaults: { width: 80, depth: 30, height: 120 },
    tuckRatio: 0.35,
    model: "lidded",
    openLabel: "Open the box",
    hangTab: true,
  },
  {
    id: "sleeve",
    name: "Sleeve",
    description: "Wrap that's open at both ends — soap, chocolate, gift sets",
    defaults: { width: 120, depth: 70, height: 30 },
    tuckRatio: 0,
    model: "sleeve",
    openLabel: "",
    opens: false,
    faces: [
      { id: "top", label: "Top" },
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
      { id: "bottom", label: "Bottom" },
    ],
  },
  {
    id: "tube",
    name: "Paper tube",
    description: "Round tube with a lift-off lid — tea, cosmetics, gifts",
    // width = diameter, depth = lid height, height = total height
    defaults: { width: 70, depth: 35, height: 150 },
    tuckRatio: 0,
    model: "tube",
    openLabel: "Lift the lid",
    sizeLabels: { width: "Diameter", depth: "Lid height", height: "Height" },
    faces: [
      { id: "front", label: "Body (wraps around)" },
      { id: "back", label: "Lid (wraps around)" },
      { id: "top", label: "Lid top" },
      { id: "bottom", label: "Bottom" },
    ],
    boardMm: 1.5,
  },
  {
    id: "cup",
    name: "Paper cup",
    description: "Hot or cold drink cup — coffee shops, juice bars",
    // width = top diameter, depth = bottom diameter
    defaults: { width: 90, depth: 60, height: 110 },
    tuckRatio: 0,
    model: "cup",
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Top diameter", depth: "Bottom diameter" },
    faces: [
      { id: "front", label: "Cup wall (wraps around)" },
      { id: "bottom", label: "Bottom" },
    ],
    noun: "Cup",
  },
  {
    id: "tub",
    name: "Ice-cream tub",
    description: "Paper tub with a press-on lid — ice cream, soup, salads",
    // width = top diameter, depth = bottom diameter
    defaults: { width: 95, depth: 78, height: 70 },
    tuckRatio: 0,
    model: "cup",
    cupLid: "tub",
    openLabel: "Lift the lid",
    sizeLabels: { width: "Top diameter", depth: "Bottom diameter" },
    faces: [
      { id: "front", label: "Tub wall (wraps around)" },
      { id: "top", label: "Lid top" },
      { id: "bottom", label: "Bottom" },
    ],
    noun: "Tub",
  },
  {
    id: "clamshell",
    name: "Burger clamshell",
    description: "Hinged food box with a lock tab — burgers, sandwiches, takeaway",
    defaults: { width: 110, depth: 110, height: 80 },
    tuckRatio: 0,
    model: "hinged",
    lidShare: 0.5,
    openLabel: "Open the lid",
    boardMm: 0.5,
  },
  {
    id: "fliptop",
    name: "Hinged-lid box",
    description: "Base with a flip-up lid in one piece — candles, tea, chocolates",
    defaults: { width: 120, depth: 80, height: 90 },
    tuckRatio: 0,
    model: "hinged",
    lidShare: 0.3,
    openLabel: "Open the lid",
  },
  {
    id: "tissue",
    name: "Tissue box",
    description: "Glued carton with an oval opening on top — tissues, wipes",
    defaults: { width: 240, depth: 120, height: 90 },
    tuckRatio: 0,
    model: "lidded",
    tissue: true,
    opens: false,
    openLabel: "",
  },
  {
    id: "popcorn",
    name: "Popcorn box",
    description: "Open box that flares out at the top — popcorn, fries, snacks",
    // width and depth = the top opening; the base is 72% of it
    defaults: { width: 100, depth: 70, height: 150 },
    tuckRatio: 0,
    model: "taper",
    taper: "popcorn",
    opens: false,
    openLabel: "",
    sizeLabels: { width: "Top width", depth: "Top depth" },
    faces: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
      { id: "left", label: "Left side" },
      { id: "right", label: "Right side" },
      { id: "bottom", label: "Bottom" },
    ],
  },
  {
    id: "pyramid",
    name: "Pyramid box",
    description: "Four triangles on a square base — favours, sweets, gifts",
    defaults: { width: 90, depth: 90, height: 110 },
    tuckRatio: 0,
    model: "taper",
    taper: "pyramid",
    opens: false,
    openLabel: "",
    sizeLabels: { width: "Base width", depth: "Base depth", height: "Height (to the tip)" },
    faces: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
      { id: "left", label: "Left side" },
      { id: "right", label: "Right side" },
      { id: "bottom", label: "Base" },
    ],
  },
  {
    id: "wine",
    name: "Wine box",
    description: "Tall carrier with a gable top and handle — wine, spirits, oil",
    defaults: { width: 95, depth: 95, height: 330 },
    tuckRatio: 0.35,
    model: "gable",
    openLabel: "",
    opens: false,
    boardMm: 0.6,
  },
  {
    id: "cupsleeve",
    name: "Cup sleeve",
    description: "Card band that slips over a hot cup — cafés, events",
    defaults: { width: 86, depth: 72, height: 55 },
    tuckRatio: 0,
    model: "cup",
    sleeveOnly: true,
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Top diameter", depth: "Bottom diameter", height: "Sleeve height" },
    faces: [{ id: "front", label: "Sleeve (wraps around)" }],
    noun: "Sleeve",
  },
  {
    id: "bag",
    name: "Shopping bag — rope handles",
    description: "Paper bag with rope handles — boutiques, gifts, events",
    // width = front, depth = side gusset, height = bag height
    defaults: { width: 260, depth: 120, height: 320 },
    tuckRatio: 0,
    model: "bag",
    bagStyle: "rope",
    openLabel: "",
    opens: false,
    sizeLabels: { depth: "Gusset (side)" },
    faces: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
      { id: "left", label: "Left gusset" },
      { id: "right", label: "Right gusset" },
    ],
    noun: "Bag",
    boardMm: 0.3,
  },
  paperBag("bagflat", "Shopping bag — flat handles", "Paper bag with flat paper handles — takeaway, retail", "flat", { width: 240, depth: 110, height: 300 }),
  paperBag("bagdie", "Die-cut handle bag", "Bag with a handle slot cut through the top — boutiques, events", "diecut", { width: 250, depth: 90, height: 320 }),
  paperBag("baggrocery", "Grocery bag", "Block-bottom bag with no handle — bakery, lunch, groceries", "none", { width: 150, depth: 90, height: 280 }),
  {
    id: "drinkcan",
    name: "Drink can",
    description: "Aluminium can printed all round — soda, beer, energy drinks",
    defaults: { width: 66, depth: 66, height: 115 },
    tuckRatio: 0,
    model: "drinkcan",
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Diameter", height: "Can height" },
    hideSizes: ["depth"],
    depthFromWidth: 1,
    faces: [{ id: "front", label: "Can body (wraps around)" }],
    usesBoard: false,
    noun: "Can",
    family: "bottle",
  },
  {
    id: "tin",
    name: "Round tin",
    description: "Metal tin with a lift-off lid — tea, cookies, candles, balm",
    // width = diameter, depth = lid height
    defaults: { width: 90, depth: 25, height: 70 },
    tuckRatio: 0,
    model: "tin",
    openLabel: "Lift the lid",
    sizeLabels: { width: "Diameter", depth: "Lid height", height: "Total height" },
    faces: [
      { id: "front", label: "Body (wraps around)" },
      { id: "back", label: "Lid side (wraps around)" },
      { id: "top", label: "Lid top" },
    ],
    usesBoard: false,
    noun: "Tin",
    family: "bottle",
  },
  pouchType("standup", "Stand-up pouch", "Doypack with bottom gusset and zipper — coffee, snacks, pet food", "standup", { width: 140, depth: 80, height: 220 }),
  pouchType("flatpouch", "Flat pouch", "Three-side seal pouch — samples, spices, masks", "flat", { width: 120, depth: 10, height: 170 }),
  pouchType("sachet", "Sachet", "Small four-side seal pack — shampoo, sauce, sugar", "sachet", { width: 70, depth: 10, height: 90 }),
  pouchType("pillowpouch", "Pillow pouch", "Chips-style bag with a back seal — snacks, candy, coffee", "pillow", { width: 160, depth: 10, height: 230 }),
  cupType("cuplid", "Coffee cup with lid", "Hot cup with a plastic sip lid — cafés, takeaway", { width: 90, depth: 60, height: 110 }, "sip"),
  cupType("coldcup", "Cold cup with dome lid", "Cup with a clear dome lid and straw — smoothies, iced coffee", { width: 95, depth: 60, height: 120 }, "dome"),
  cupType("bucket", "Food bucket", "Big paper bucket — popcorn, fried chicken", { width: 180, depth: 130, height: 190 }),
  {
    id: "shoulder",
    name: "Shoulder box",
    description: "Lid and base with a neck between — perfume, watches, luxury",
    defaults: { width: 120, depth: 120, height: 120 },
    tuckRatio: 0,
    model: "shoulder",
    openLabel: "Lift the lid",
    boardMm: 1.5,
  },
  {
    id: "can",
    name: "Tin can",
    description: "Metal can with a wrap-around label — food, drinks, paint",
    defaults: { width: 73, depth: 73, height: 110 },
    tuckRatio: 0,
    model: "can",
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Diameter", height: "Can height" },
    hideSizes: ["depth"],
    depthFromWidth: 1,
    faces: [{ id: "front", label: "Label (wraps around)" }],
    usesBoard: false,
    noun: "Can",
    family: "bottle",
  },
  {
    id: "jar",
    name: "Cream jar",
    description: "Short jar with a screw lid — creams, balms, candles",
    // width = diameter, depth = lid height, height = total height
    defaults: { width: 70, depth: 25, height: 60 },
    tuckRatio: 0,
    model: "jar",
    openLabel: "Unscrew the lid",
    sizeLabels: { width: "Diameter", depth: "Lid height", height: "Total height" },
    faces: [
      { id: "front", label: "Label (wraps around)" },
      { id: "top", label: "Lid top" },
    ],
    usesBoard: false,
    noun: "Jar",
    family: "bottle",
  },
  {
    id: "bottle",
    name: "Pill bottle",
    description: "Plastic bottle with screw cap — vitamins, pills, powders",
    // width = diameter, depth = cap height, height = total height
    defaults: { width: 60, depth: 26, height: 105 },
    tuckRatio: 0,
    model: "bottle",
    bottle: "pill",
    bodyColor: "#1b1b1f",
    openLabel: "Unscrew the cap",
    sizeLabels: { width: "Diameter", depth: "Cap height", height: "Total height" },
    faces: [
      { id: "front", label: "Label (wraps around)" },
      { id: "top", label: "Cap top" },
    ],
    usesBoard: false,
    noun: "Bottle",
    family: "bottle",
  },
  bottleType("water", "Water bottle", "Clear PET bottle with screw cap — water, juice, drinks", "water", { width: 65, height: 210 }, "#e8f1f8", { label: "Unscrew the cap" }, "Cap top"),
  bottleType("winebottle", "Wine bottle", "Glass bottle with a foil capsule — wine, spirits, olive oil", "wine", { width: 76, height: 300 }, "#1f3b26", null, null, true),
  bottleType("beer", "Beer bottle", "Long-neck glass bottle with crown cap — beer, soda, kombucha", "beer", { width: 60, height: 230 }, "#5c3310", null, "Crown cap", true),
  {
    id: "whiskey",
    name: "Square whiskey bottle",
    description: "Square glass bottle with a cork stopper — whiskey, gin, rum",
    defaults: { width: 80, depth: 80, height: 290 },
    tuckRatio: 0,
    model: "squarebottle",
    squareBottle: "whiskey",
    bodyColor: "#ffffff",
    openLabel: "Pull the cork",
    sizeLabels: { width: "Width", depth: "Depth", height: "Total height" },
    faces: [
      { id: "front", label: "Front label" },
      { id: "back", label: "Back label" },
    ],
    usesBoard: false,
    noun: "Bottle",
    family: "bottle",
  },
  {
    id: "jug",
    name: "Milk jug",
    description: "Plastic jug with a handle — milk, juice, water, oil",
    defaults: { width: 150, depth: 150, height: 260 },
    tuckRatio: 0,
    model: "squarebottle",
    squareBottle: "jug",
    bodyColor: "#f7f7f2",
    openLabel: "Unscrew the cap",
    sizeLabels: { width: "Width", depth: "Depth", height: "Total height" },
    faces: [{ id: "front", label: "Front label" }],
    usesBoard: false,
    noun: "Jug",
    family: "bottle",
  },
  {
    id: "squeeze",
    name: "Squeeze tube",
    description: "Soft tube standing on its cap — cream, toothpaste, gel",
    defaults: { width: 40, depth: 40, height: 150 },
    tuckRatio: 0,
    model: "squeeze",
    bodyColor: "#ffffff",
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Diameter", height: "Length (with cap)" },
    hideSizes: ["depth"],
    depthFromWidth: 1,
    faces: [{ id: "front", label: "Tube (wraps around)" }],
    usesBoard: false,
    noun: "Tube",
    family: "bottle",
  },
  bottleType("dropper", "Dropper bottle", "Glass bottle with a dropper — serums, oils, tinctures", "dropper", { width: 36, height: 110 }, "#7a4a1a", { label: "Pull out the dropper" }, null),
  bottleType("pump", "Pump bottle", "Lotion pump bottle — lotion, hand wash, shampoo", "pump", { width: 60, height: 190 }, "#f4f1ea", null, null),
  bottleType("spray", "Spray bottle", "Fine-mist sprayer — toner, sanitiser, room spray", "spray", { width: 45, height: 160 }, "#ffffff", null, null),
  bottleType("shampoo", "Flip-cap bottle", "Squeeze bottle with flip-top cap — shampoo, conditioner, sauces", "shampoo", { width: 65, height: 200 }, "#ffd6e0", { label: "Take off the cap" }, "Cap top"),
  bottleType("sauce", "Sauce bottle", "Slim glass bottle — hot sauce, syrups, dressings", "sauce", { width: 50, height: 190 }, "#ffffff", { label: "Unscrew the cap" }, "Cap top"),
  bottleType("supplement", "Supplement bottle", "Wide-mouth capsule bottle — vitamins, capsules, gummies", "supplement", { width: 55, height: 104 }, "#ffffff", { label: "Unscrew the cap" }, "Cap top"),
  bottleType("protein", "Protein tub", "Big powder tub with a screw lid — protein, pre-workout, creatine", "protein", { width: 120, height: 190 }, "#161616", { label: "Unscrew the lid" }, "Lid top"),
  bottleType("medbottle", "Medicine plastic bottle", "Glossy HDPE bottle with a wide screw cap — pills, vitamins, capsules", "medicine", { width: 45, height: 86 }, "#ffffff", { label: "Unscrew the cap" }, "Cap top"),
  bottleType("efftube", "Tablet tube", "Slim tube with a snap cap — effervescent tablets, electrolytes", "tablettube", { width: 30, height: 150 }, "#e9ecef", { label: "Open the cap" }, "Cap top"),
  {
    id: "supbox",
    name: "Supplement box",
    description: "Tuck-end carton sized for a supplement bottle — vitamins, capsules",
    defaults: { width: 72, depth: 72, height: 135 },
    tuckRatio: 0.35,
    model: "lidded",
    openLabel: "Open the box",
  },
  {
    id: "tshirt",
    name: "T-shirt",
    description: "Crew-neck tee, print front and back — merch, teams, events",
    defaults: { width: 520, depth: 520 * GARMENT_SPAN_HINT, height: 720 },
    tuckRatio: 0,
    model: "garment",
    garment: "tshirt",
    bodyColor: "#f4f4f2",
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Chest width (laid flat)", height: "Body length" },
    hideSizes: ["depth"],
    depthFromWidth: GARMENT_SPAN_HINT,
    faces: [
      { id: "front", label: "Front (whole panel)" },
      { id: "back", label: "Back (whole panel)" },
    ],
    usesBoard: false,
    noun: "Shirt",
  },
  {
    id: "polo",
    name: "Polo / collar T-shirt",
    description: "Polo shirt with collar and button placket — uniforms, corporate, sports",
    defaults: { width: 530, depth: 530 * GARMENT_SPAN_HINT, height: 730 },
    tuckRatio: 0,
    model: "garment",
    garment: "polo",
    bodyColor: "#1d3557",
    openLabel: "",
    opens: false,
    sizeLabels: { width: "Chest width (laid flat)", height: "Body length" },
    hideSizes: ["depth"],
    depthFromWidth: GARMENT_SPAN_HINT,
    faces: [
      { id: "front", label: "Front (whole panel)" },
      { id: "back", label: "Back (whole panel)" },
    ],
    usesBoard: false,
    noun: "Shirt",
  },
  garmentType("longsleeve", "Long-sleeve T-shirt", "Crew neck with long sleeves — merch, uniforms, winter wear", "longsleeve", { width: 520, height: 720 }, 2, "#f4f4f2"),
  garmentType("hoodie", "Hoodie", "Hooded sweatshirt with kangaroo pocket and drawstrings — merch, teams", "hoodie", { width: 560, height: 700 }, 2, "#2b2d42"),
  garmentType("tote", "Tote bag", "Canvas bag with two straps — shops, events, giveaways", "tote", { width: 380, height: 420 }, 1, "#efe6d2", {
    width: "Bag width",
    height: "Bag height",
  }),
  bottleType("perfume", "Perfume bottle", "Glass bottle with a heavy cap — perfume, cologne", "perfume", { width: 60, height: 120 }, "#ffffff", { label: "Lift the cap" }, "Cap top"),
];

/** Groups for the box picker and the Dielines page. */
export const CATEGORIES = [
  { id: "product", label: "Product boxes", ids: ["tuck", "straight", "autolock", "snaplock", "square", "sealend", "tissue"] },
  { id: "retail", label: "Retail & display", ids: ["window", "hangtab", "display", "blistercard"] },
  { id: "shipping", label: "Shipping", ids: ["mailer", "rsc", "fullflap", "opentop", "locktray", "envelope"] },
  { id: "food", label: "Food boxes", ids: ["pizza", "cake", "bakery", "foodtray", "clamshell", "takeout", "popcorn", "gable", "gablewin", "wine"] },
  { id: "bags", label: "Paper shopping bags", ids: ["bag", "bagflat", "bagdie", "baggrocery"] },
  { id: "cups", label: "Cups & tubs", ids: ["cup", "cuplid", "coldcup", "cupsleeve", "tub", "bucket"] },
  { id: "pouches", label: "Pouches & sachets", ids: ["standup", "flatpouch", "sachet", "pillowpouch"] },
  { id: "cans", label: "Cans & tins", ids: ["can", "drinkcan", "tin"] },
  { id: "gift", label: "Gift & rigid", ids: ["twopiece", "shoulder", "fliptop", "drawer", "sleeve", "pillow"] },
  { id: "shapes", label: "Shapes & tubes", ids: ["triangle", "pentagon", "hexagon", "octagon", "pyramid", "tube"] },
  { id: "supplements", label: "Supplements", ids: ["supplement", "protein", "efftube", "supbox"] },
  { id: "apparel", label: "T-shirts & apparel", ids: ["tshirt", "polo", "longsleeve", "hoodie", "tote"] },
  { id: "bottles", label: "Bottles & jars", ids: ["water", "winebottle", "whiskey", "beer", "sauce", "jug", "dropper", "pump", "spray", "shampoo", "squeeze", "perfume", "medbottle", "bottle", "jar"] },
] as const satisfies readonly { id: string; label: string; ids: readonly BoxTypeId[] }[];

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export const categoryOf = (id: BoxTypeId): CategoryId =>
  CATEGORIES.find((c) => (c.ids as readonly BoxTypeId[]).includes(id))?.id ?? "product";

export const getBoxType = (id: BoxTypeId) =>
  BOX_TYPES.find((b) => b.id === id) ?? BOX_TYPES[0];

// garments run to ~720 mm long and blister bubbles can be shallow, so the range is wide
export const SIZE_LIMITS = { min: 5, max: 1200 };
