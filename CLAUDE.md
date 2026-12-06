# PackMock (working name)

Open-source, browser-based 3D packaging mockup and dieline tool — a Pacdora-style product
with our own brand. Owner: Abdullah (gives design feedback). Talk to him in Banglish.

## Status
- v0.1 done: 3D box editor in `apps/web` — 3 box types, size in mm, artwork per face,
  white/kraft board, matte/gloss, lid open animation, PNG export (HD/2K/4K, transparent),
  MP4 video export (spin / open-close / spin+open; 720p–4K) via WebCodecs + mp4-muxer.

- v0.2 done: dieline engine `src/lib/dieline/` (pieces + creases → cut lines auto-computed),
  reverse tuck end (tuck + square) and mailer (FEFCO 0427-style), 3D/Dieline toggle,
  SVG / PDF (jsPDF) / EPS download at 1:1. Known gap: 3D mailer model is still the tuck-style shape.

- v0.3 done: mm / cm / inch units; full site structure — `/` home, `/mockups`, `/dielines`,
  `/pricing`, `/about`, `/login`, `/signup`, `/verify` (6-digit code UI), `/dashboard`, 404,
  `/editor` (supports `?type=mailer&view=dieline`). Auth/save screens are UI only (TODO(backend)).
- v0.4 done: 5 box types — reverse tuck, straight tuck, mailer, square, drawer (tray + sleeve on one
  sheet). BoxType.model picks the 3D model (lidded / mailer with front flap / drawer with sliding tray);
  models register `sceneRegistry.applyOpen` so the slider and video export open any box.
- v0.5 done: Pill bottle (`model: "bottle"`, `BottleModel.tsx`, shape maths in `src/lib/bottle.ts`):
  lathe body, ridged cap that unscrews, wrap label (front artwork) + cap top artwork; size fields
  re-labelled Diameter / Cap height (depth) / Total height; label dieline = circumference + 6 mm overlap.
  BoxType now has optional sizeLabels, faces, usesBoard, noun, family.
- v0.6 done: Pro dieline details. `dieline/shape.ts` (fillet, offsetOutline, safeAreas); every dieline
  has 3 mm bleed (green dashed) + 3 mm safe zone (pink dotted) + `sheet` bounds; tuck ends have thumb
  notch, rounded dust flaps, slit locks; board thickness + Inside/Outside size (`panelSize`, store
  `thickness`/`sizeMode`, LeftPanel select; mailer defaults to 1.5 mm E-flute). SVG/PDF/EPS exports have
  Bleed/Safe/Cut/Crease layers, title with W×D×H + board, and a colour legend.
- v0.7 done: 5 new boxes (11 types total). `autolock` (crash-lock bottom, `crashLockBottom()`),
  `window` (front window cut + PET film in 3D, `windowRect()`), `pillow` (lens end flaps with curved
  folds via `bow()`, curved-surface 3D), `gable` (45° roof, handle panels with hole, gable triangles,
  crash-lock bottom; `gableParts()`, `standingHeight()` for scale/floor), `hexagon` (6 panels, hex lid
  + base with tucks, width = corner to corner, depth follows width). 3D helpers moved to
  `components/editor/parts.tsx` (Panel, ShapePanel, holedRect…); new models in `ShapedModels.tsx`.
  BoxType gained `opens`, `window`, `hideSizes`, `depthFromWidth`.
- v0.8 done: 5 more (16 types). `snaplock` (1-2-3 bottom, `snapLockBottom()`, fold order numbered),
  `twopiece` (base tray + lid tray `LID_GAP` bigger, `lidHeight()`, lid lifts in 3D), `pizza` (mailer
  with steam vents, E-flute), `cake` (one-piece bakery box, lid window `lidWindowRect()`, short lid
  flap `CAKE_FLAP`; LiddedBox takes `lidFlap` + `lidWindow`), `display` (counter display, sloping
  sides, double back wall whose header folds over to face the shopper; `DISPLAY_FRONT`).
  BoxType gained `lidFlapRatio`, `lidWindow`, `boardMm` (default board per type).
  Fixed bleed bug: `offsetOutline` dropped the first corner when the loop's closing point differed
  by a rounding hair; it now also removes self-crossing loops in narrow notches (`removeLoops`).
  Note: the browser pane sometimes shows a stale screenshot of the 3D canvas — nudge the viewport
  size (resize_window 1001×900) to force a repaint before judging.
- v0.9 done: Design editor (2D ↔ 3D).
  - Every dieline spec has `faces` (FaceRegion = rect + clockwise `rot`) saying which part of the flat
    sheet becomes which 3D face, read upright from outside (top: front edge at the bottom; bottom:
    front edge at the top). Base-centred layouts (mailer, cake, trays, display) are the box seen from
    below, so their flat-left wall is the 3D right wall (rot 90) and the base turns 180. `sideBySide`
    merges faces (b wins). Hexagon right/left span two panels → `useSplitMaterial` halves.
  - `lib/design/types.ts` (Layer: image/text/rect/ellipse in mm, rotation, opacity, text props;
    `measureText`), `lib/design/bake.ts` (paint on canvas clipped to bleed → `bakeSheet`, `bakeFaces`
    crops per face → object URLs).
  - Store: `design {bg, layers}`, `selected`, `designArt` (wins over quick `artwork` uploads), layer
    actions; text layers auto-fit their box around the centre. View is "3d" | "design" | "dieline".
  - `DesignBaker` (debounced re-bake), `DesignView` (SVG canvas: drag, corner resize, top-dot rotate,
    Shift snaps, arrows nudge, Delete), `DesignPanel` (add text/image/shape, background, selected layer
    settings, layer list), `designActions.ts` (new layers land on the front panel).
  - Downloads: "Print PDF" = baked design at ~300 dpi under the vector dieline (`dielineToPDF(..., art)`).
- v0.10 done: undo/redo, autosave, PSD.
  - Undo/redo: store `past`/`future` (100 steps); every design change goes through `commit()`, and
    changes < 450 ms apart merge into one step (a drag, typing). Ctrl/⌘+Z, Ctrl+Y / Ctrl+Shift+Z, buttons.
  - Autosave: `lib/design/persist.ts` (IndexedDB "packmock": `projects` key "current", `assets` = image
    blobs keyed by `layer.asset`). `ProjectAutosave` restores on open (fresh object URLs), prunes unused
    assets, THEN applies ?type/?view, then saves 600 ms after any change. Header shows "Saved in this browser".
  - PSD: `lib/design/psd.ts` (ag-psd 34, lazy import) → Background colour, Artwork group (one layer per
    design layer, cropped to its box), Dieline group (guides hidden, cut+fold). 300 dpi, capped at
    5000 px (big mailers ≈ 180 dpi). Text is raster (named "Text: …"), not live PS text yet.
  - Dev-only `window.__dev` lazy helpers (psd, agpsd, boxes) for browser tests.
  - Not yet: image crop/fit inside a frame, live PS text, multiple saved projects (needs backend).
- v0.11 done: 12 more types (28 total, `DIELINE_NAMES` lists them all).
  - `slotted(s, "half"|"full"|"open")` = FEFCO 0201 RSC / 0203 full overlap / 0200 open top (4 mm
    `SLOT`s, manufacturer's joint); `sealEnd` (cereal-style glued ends); `tuckEnd({hang:true})` =
    hanging tab box (double tab with `euroHole()` on the back, lid moves to the front, bottom to the back);
    `cake(s, false)` = bakery box; `tray()` = food tray; `sleeve()` alone; `paperTube` (body wrap, lid
    wrap, two discs; `tubeParts`).
  - `polygon(s, n)` replaces the hexagon builder (`hexagon = polygon(s, 6)`): triangle/pentagon/
    hexagon/octagon; width = corner to corner (`polygonDims`), lid on panel ⌊n/2⌋, base on panel 0,
    tuck via `edgeFlap` on the far edge, dust flaps on panels not next to a lid. `polygonPanels(n)` maps
    panels to faces (+ split share). BoxType `sides`, `polygonBox()` preset helper.
  - 3D: `PolygonModel` (lid/base outlines built from the flat polygon so artwork matches; hinge group
    rotated to the lid panel), `OpenBoxModel` (model "tray"), `DrawerBox withTray={false}` (model
    "sleeve"), `TubeModel` (lid lifts; model "tube"), LiddedBox `hang` (tab with euro hole, lid hinged
    at the front, lid panel rotated [-90°,0,180°] so art stays upright). `useSplitMaterials` for n panels.
  - BoxType `hangTab` adds the tab height in `standingHeight`.
- v0.12 done: 10 more types (38 total), box picker has search + category chips (`CATEGORIES`).
  - Round things map art from the flat: `frustumWrap(top, bottom, h)` gives the arc (R1, R2, theta,
    box); `RoundModels.tsx` `frustumGeometry` puts the arc's UVs on the cone, so a design on the flat
    arc lands exactly on the 3D cup (centre of the arc = front). Paper cup, cup sleeve (plain cup
    drawn around it, `CUP_AROUND_SLEEVE`), ice-cream tub (`paperCup(s, true)` adds a lid disc with a
    `TUB_SKIRT` crease ring; lid = capRef). `CanModel` (metal + label), `JarModel` (lathe body, label,
    screw lid on capRef; depth = lid height).
  - Shopping bag (`bagParts`, SOS bottom, rope handles in 3D), shoulder box (base + lid trays, neck
    sleeve; lid lifts), tissue box (`sealEnd(s, true)`: stadium cut from `tissueHole`, top flaps kept
    clear of it; 3D lid has the hole + a tissue).
  - Hinged-lid boxes (`hinged(s, lidShare)`; burger clamshell 0.5, flip-top 0.3): base + lid trays in
    one piece, lock tab + slot. Lid and base walls are far apart on the sheet, so a face can now have
    `more` regions: `FaceRegion.more` parts are cropped, turned and stacked under the first by
    `cropFace`; 3D panels take their band of the image with `useBandMaterials` (top..bottom fractions).
  - Lid lifts were kept small (jar ×1.1, shoulder ×1.1) so the open lid stays in frame.
- v0.13: popcorn, pyramid, wine box (41 total). `tapered(s, "popcorn"|"pyramid")` + `taperParts`:
  base + four sloping walls (`dedupe` turns the pyramid's walls into triangles), glue flaps on both
  slanted edges of the side walls (`edgeGlueFlap`). Popcorn width/depth = top, base = `POPCORN_BASE`.
  3D `TaperModel` builds each wall from the same outline (ShapePanel, tilted by atan(lean/H)).
  Wine = gable preset (buildDieline now picks builders by `model` for gable and hinged).
  Test tip: text on a face with rot 90 needs layer rotation 270 on the sheet to read upright.
- v0.14: 12 more (53 total) + new picker groups: Paper shopping bags, Cups & tubs, Pouches &
  sachets, Cans & tins (Bottles & jars now just bottle + jar).
  - Bags: `shoppingBag(s, BagStyle)` rope | flat (separate strap strips, `strap` 13 mm) | diecut
    (`bagHandleHole` slot through front/back + band) | none (grocery, saw-tooth top). BoxType `bagStyle`;
    `paperBag()` preset helper. 3D `BagModel style` (flat straps = squashed tube, diecut = holed panels).
  - `lib/dieline/flexible.ts`: `pouch(s, PouchKind)` standup (front | gusset | back, zipper, notches)
    / flat / sachet (saw-tooth) / pillow (fin seal; back face = two halves joined side by side via
    `FaceRegion.moreDir = "right"`); `pouchParts`. `drinkCan` (printed body, `drinkCanParts`),
    `roundTin` (body wrap, lid wrap = back face, lid top; `tinParts`, depth = lid height).
  - 3D: `PouchModel.tsx` (puffed grid surfaces, flat seals, opened gusset ellipse), `DrinkCanModel`
    (lathe can + printed band), `TinModel` (lid on capRef lifts), CupModel `lid` = tub | sip | dome
    (BoxType `cupLid`, replaces `tubLid`; dome adds straw → standingHeight +90). `cupType()`/`pouchType()` presets.
- v0.15: bottle library (62 total). `lib/bottle.ts` `bottleShape(BottleShapeId, size)` → lathe outline
  `pts`, `closure` {kind, r, y0, h}, `label` band, `glass`, `capColor`, `capTop`, `liquid`. Shapes: pill
  (old profile, depth = cap height), water, wine (id "winebottle" — "wine" is the gable wine box),
  beer, dropper, pump, spray, shampoo (flip cap), sauce, perfume. `BottleModel shape=` draws any of them
  (closures: ridged/screw/crown ridged cylinders, capsule, dropper collar + bulb, pump, spray head,
  flip cap, overcap). Glass = plain transparent (opacity 0.42, no env map so transmission looked
  milky) with a liquid lathe inside. BoxType `bottle`, `bodyColor` (store `setBoxType` swaps to it
  unless the person picked their own colour; also resets `lidOpen` to 0). `bottleType()` preset;
  `labelSize(size, shape)`; picker draws each bottle's silhouette (`BottleIcon`).
- v0.16 (65 total): wine + beer neck labels (`BottleShape.neckLabel`, face "back", second rect in
  `bottleLabel`). Square bottles: `squareBottle("whiskey"|"jug", size)` in lib/bottle.ts; 3D
  `SquareBottleModel.tsx` lofts superellipse cross-sections (power 6 whiskey / 3.2 jug) easing into a
  round neck (jug neck sits towards the back, `neckZ`), labels are patches that hug the face, jug has a
  tube handle; opaque body must be FrontSide (DoubleSide gave shadow speckle). Dieline
  `squareBottleLabels` (front + back label). Squeeze tube: `squeezeParts`/`squeezeTube` (flexible.ts),
  3D `SqueezeTubeModel` (circle → flat crimp, same girth). download.ts + LeftPanel now use
  `usesBoard !== false` instead of `model !== "bottle"`; store picks `bodyColor` for any type that has one.
- v0.17 (71 total): Supplements group — bottle shapes "supplement" (wide mouth, tall ridged cap),
  "protein" (tub), "tablettube" (id efftube), plus "supbox" (reverse tuck preset). Apparel group —
  `lib/garment.ts`: `garment(id, size, "front"|"back")` outline (y down from shoulder top; front neck
  deeper; polo shallower), `garmentPattern` dieline = front + back flat panels, print area as panels
  (safe zone); `poloParts` (collar, placket, buttons). width = chest flat, height = body length, depth =
  span (`GARMENT_SPAN` 1.6, hidden). 3D `GarmentModel.tsx`: grid over the outline, outside points snap
  to the edge, triangles whose centre is off the cloth are dropped (else hollows like the neck filled
  with black), puff = T·sqrt(d/dm); inner BackSide material; crew rib = tubes along both necklines; polo
  collar = band round the neck (front ends in two points with a gap), placket patch + buttons.
  Garments start matte (store).
- v0.18 (77 total): apparel + longsleeve, hoodie (hood = flattened ellipsoid behind the neck,
  lining disc, drawstrings, kangaroo pocket, rib bands), tote (rectangle + two strap strips);
  `garmentSpan(id)`; standingHeight adds tote straps / hood. Editor snapping: `lib/design/snap.ts`
  (`snapTargets` = sheet centre, every face's edges + centre, other layers' boxes; `snapMove` within
  7 screen px), green guide lines while dragging, Alt = free move. New dielines in
  `lib/dieline/cards.ts`: `lockCornerTray` (model "tray"; inner end walls fold over corner flaps, tabs
  lock into base slots), `envelope` (faces front / back = bottom flap rot 180 / top = closing flap
  rot 180; 3D `EnvelopeModel`, flap swings back with lidOpen), `blisterCard` (folded card, window +
  euro hole on both layers; 3D `BlisterModel`, clear bubble + stand-in product) in
  `components/editor/FlatModels.tsx`.
  Geometry fix: `resolveDieline` keeps exact piece corners and snaps cut points within 0.001 mm
  (before, values like 11.0075 rounded two ways → outline not closed → no bleed → blank 3D art).
  Grocery bag saw-tooth is now part of the body outline (it never had a bleed before).
  Test sweep: every type × 10 sizes × 4 thicknesses × inside/outside has a closed bleed (only
  gable/wine fail at 13 mm depth with 3 mm board).
- v0.19 (78 total): Chinese takeout box `takeoutBox` (cards.ts) = popcorn `tapered` body + top flaps
  (front/back meet in the middle, front tab → slit in back flap, side tuck flaps). Each wall's face
  holds its flap on top; 3D `TakeoutModel` (FlatModels.tsx) splits each face with
  `useBandMaterials` (flap band / wall band), flaps hinge on the wall top edges, wire handle =
  TubeGeometry arc. Open/close goes through `openFnRef` (BoxModel passes it; the model sets
  `openRef.current = (v) => …`), so the video exporter can animate it too.
- v0.20 (79 total): "gablewin" = gable model with `window: true` → `gable(s, withWindow)` cuts
  `windowRect` in the front; `GableModel withWindow` uses holedRect + film. Fixed `euroHole`: the peg
  bump arc compared against the un-wrapped start angle and swept downward through the slot
  (self-crossing hole; hangtab boxes had it too) — now goes over the top. Blister `cardShape` drops
  the repeated closing point of holes. Envelope, blister card, takeout, gable-window all seen on
  screen and look right.
- v0.21 editor layout (Abdullah's asks): LEFT panel = Product card + "Change product" (opens
  `ProductPicker.tsx`, a portal modal with search, groups, grid; `ProductIcon` lives there), Size
  (unit, Auto/Custom `sizeLink`, fields, "Back to the standard size", inside/outside, board),
  Material (board, bottle Body Solid/Clear/Frosted = `clarity`, finish, colour), Preview (open,
  turn, background). RIGHT panel = Pacdora-style "Upload design": `FlatLayout` SVG of the dieline
  (browser-only via useSyncExternalStore — server/client float digits differ → hydration
  mismatch), each face a click target; per-face list Upload/Replace/Remove; "Upload full dieline
  artwork", "Same on every side", "Design online". Uploads are DESIGN LAYERS (`placeFaceImage` in
  designActions.ts, id `face-<face>` / `face-sheet`, rotation 360−rot so it reads upright, 1.5 mm
  past the folds, kept under the person's own layers, stored via putAsset → survive reload). The
  old quick `artwork` state is no longer set by the UI (3D still falls back to it).
  Auto sizing scales all sides from a fixed `ratioBase` (set on auto / new type) so typing
  "1","15","150" can't wreck the ratio. 3D scale = `sceneScale(id, size)` (boxes.ts): the type's
  default size is the yardstick, so one side growing doesn't visibly shrink the others; only far
  bigger/smaller models are pulled back into frame (Scene floor uses it too).
  `bodyMaterial(clarity, …)` (BottleModel.tsx) shared with SquareBottleModel; liquid shows when
  not solid; going see-through from an untouched dark plastic sets the colour white.
  SIZE_LIMITS now 5–1200 mm (garments are 700+ mm; the old 600 max clipped them on blur).
  Drag & drop from the computer (designActions: `draggingFiles`, `droppedFile`, `faceAt`,
  `dropOnSheet`): Upload-design flat layout + its face list → that face (outside faces → whole
  sheet); Dieline view → face under the drop (highlight + note); Design view → image layer centred
  on the drop point; 3D view → front. EditorApp blocks the browser from opening a file dropped
  anywhere else. Test drops with `new DragEvent(type, { dataTransfer })` + DataTransfer.items.add.
- v0.22 Workspace (Pacdora-style, `/workspace`, `components/workspace/Workspace.tsx`): sidebar
  Projects / Favourites, "+ Create" (ProductPicker with `onPick` → `/editor?type=X&create=1`),
  tabs by product family, search, sort (last saved / newest / name), grid/list, cards with 3D
  thumbnail + ⋯ menu (open, rename inline, duplicate, favourite, new tab, delete). `/dashboard`
  redirects there; header button "Workspace"; login + verify previews push to /workspace.
  Storage `persist.ts`: many projects in the "projects" store keyed by id as
  `{ meta: ProjectMeta, snap }` (meta = name, boxType, dates, favorite, thumb JPEG data URL);
  the old single "current" record migrates to "My first project"; `pruneAssets()` keeps images
  used by any project; last opened id in localStorage. Editor URLs: `?project=id` opens one;
  `?type=X` starts a new one (saved on first change, then the address becomes ?project=);
  `&create=1` saves at once; plain /editor reopens the last project. Store has projectId /
  projectName (follows the product name until renamed); header shows ← Workspace, name input,
  Saved. Autosave also fires on designArt so the card picture shows the artwork; thumbnail =
  3D canvas (preserveDrawingBuffer) drawn into 400×300. ProjectAutosave waits a microtask so
  React's dev double mount can't create a project twice. Backend later: swap persist.ts only.
- Remote viewing: `npm run tunnel` (in apps/web, with `npm run dev` running) starts a Cloudflare
  quick tunnel and prints a random https://….trycloudflare.com link; `next.config.ts` allows
  `*.trycloudflare.com` in `allowedDevOrigins`. The link changes every start and dies when the PC
  or the process stops. cloudflared binary: `node node_modules\cloudflared\lib\cloudflared.js bin
  install` (npm doesn't run its postinstall). Real hosting later = Vercel.
- Testing note: when the browser pane is covered on Abdullah's PC, rAF stops — screenshots go
  stale and R3F doesn't render. Check with numbers (readPixels / sampling baked art) instead.
- Project lives at `E:\Projects\packmock`. Abdullah's logo goes in `logo/` → copy to
  `apps/web/public/` and set `brand.logo`. Work only inside this folder (owner's request).

## Roadmap (in order)
1. More dielines: bottle carrier, card wallet, five-panel wrap, square-bottom pouch, hinged tin
   (the "coming soon" list on /dielines).
2. Editor polish: templates, image crop, Google fonts, live PSD text
3. More 3D shapes: trigger spray, airless pump, jerry can, gift box with ribbon, blister pack
4. Backend `apps/api` (Express + TypeScript + MongoDB): accounts, saved projects, uploads
6. Auth: Better Auth with email OTP verification (Gmail SMTP) + Google login
7. Free / Paid (open-core): free = editor + 720p + watermark; paid = 4K, cloud render, premium templates
8. Desktop app `apps/desktop` (Electron), installers on GitHub Releases
9. Landing site, docs, then domain + hosting

## Layout
- `apps/web` — Next.js 16 (App Router, TypeScript, Tailwind v4). Read `apps/web/AGENTS.md`:
  this Next.js version differs from older docs; check `node_modules/next/dist/docs/`.
- `src/config/brand.ts` — name, tagline, colours. Change branding ONLY here.
- `src/lib/boxTypes.ts` — box presets (sizes in mm).
- `src/store/editor.ts` — Zustand store for all editor state.
- `src/components/editor/` — UI panels, `Scene.tsx` (R3F canvas), `BoxModel.tsx` (parametric box).
- `src/lib/exporter.ts` — PNG + MP4 export. `src/lib/sceneRegistry.ts` — handles the exporter uses.

## Rules
- Never commit `.env` or any secret. Use `.env.example` with empty values.
- Validate every upload (type + size) on client AND server.
- Passwords hashed (argon2), sessions in httpOnly cookies, rate-limit login/OTP.
- On Windows use `cmd` for npm (PowerShell blocks npm.ps1 here).
- Before finishing a change: `npx tsc --noEmit`, `npx eslint src`, `npm run build` in `apps/web`.
- `npm run build` shares `.next` with the dev server: afterwards stop dev, delete `.next`, restart
  `npm run dev` — otherwise the dev site serves stale CSS (this once broke page scrolling).

## Deploy
- GitHub: https://github.com/jannatulmaoya-JM/packmock (public, branch `main`). Commits are made as
  "Jannatul Maoya" (repo-local git config); `git push` works with the PC's saved login.
- Vercel (Jannat's Hobby account, project "web", Root Directory `apps/web`):
  https://web-chi-livid-5ivk3rbmis.vercel.app — every push to `main` redeploys it in 1–2 minutes.
- Share links like `/editor?sample=vapocure` and `/editor?type=supplement` work there too.
- Projects, uploads and the "My uploads" library live in each browser's IndexedDB per site address,
  so the Vercel site, localhost and old tunnel links each have their own (until the backend exists).
- The cloudflared tunnel (`npm run tunnel`) is only for showing the local dev site now.

## Dielines pages and Mockup Studio (v0.23)
- /dielines → group cards; /dielines/<group> → products (picture, dieline on hover); /dielines/<group>/<id>
  → product page. Groups and blurbs: `src/lib/catalog.ts`. Product pictures: `public/products/<id>.webp`,
  rendered from the 3D editor (lid 40% open for boxes, camera fitted to the model, background #e9ecf1).
  To redo them: a temporary dev-only route that writes the posted WebP into public/products, driven from
  the editor in the browser; delete the route afterwards (it must never ship).
- /mockups → scene gallery; /studio/<scene> → Mockup Studio (full screen). Scenes are vector layers on a
  1600×1200 artboard in `src/lib/mockup/scenes.ts`; `render.ts` draws them on canvas (design slots warped
  into four corners); `export.ts` makes PNG/JPG/PDF/SVG/PSD. Studio state: `components/mockup/studioStore.ts`.
  Overlay layers (glare, light, shade) are locked so clicks reach the design; unlock them in the layer list.
- Studio work isn't saved between visits yet (export it); the uploaded design stays while you switch scenes.
