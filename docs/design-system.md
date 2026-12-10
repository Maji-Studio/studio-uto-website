# Studio Uto design system

The reference for the Studio Uto design system. It covers tokens, type, components, slide templates and brand rules. The system lives in the Figma Slides file and is derived from this website. **Keep this file current.** Any change to the Figma library, or to the website tokens it mirrors, updates this file in the same session. Add a line to the [Changelog](#changelog) too.

- **Figma file:** https://www.figma.com/slides/799CnBtLPVDjUiuLNBH7ek (fileKey `799CnBtLPVDjUiuLNBH7ek`)
- **Source of truth for style:** `src/styles/global.css`, `src/components/home/SiteHeader.tsx`, `src/components/home/Logo.tsx`, `src/components/home/studio/Facts.tsx`, `src/components/impressionen/EntityRow.tsx`, `src/app/(frontend)/kontakt/page.tsx`
- **Source of truth for facts:** the Payload CMS (`/admin`: Website, Information, Impressionen). A fresh database starts from `scripts/seed-data.ts`. Never invent numbers.
- **Decisions:** [ADR 0002](adr/0002-figma-design-system-website-style.md)
- **Shareable page:** https://claude.ai/artifact/5vtMAX3ixK4L7cjR959BrW. It is a browsable mirror of this file with tokens, type specimens, component previews, the glyphs and the wordmark. When you change tokens, components or brand rules here, update the matching files in that artifact too: `project/tokens.json`, `project/README.md`, `project/components/<Name>/`. This file wins if the two disagree.

## Principles

1. **Website style, not grids.** Use the cropped UTO wordmark, black chips, and big regular Helvetica set flush left that sinks to the bottom. The ground is mid-grey `#A9A9A6` or white. Don't use hairline ledgers, numbered rails or column rules.
2. **Renting is the point.** Every deck ends on the rates and "Jetzt anfragen" (info@atelier-uto.ch).
3. **Build only from instances.** Change components only in the hidden row `00 Bibliothek`, never on a slide.
4. **Bind, don't hardcode.** Every fill uses a `UTO / Color` token and every text uses a text style.

## Where things live in the file

Slide rows, in order:

| Row | Content |
|---|---|
| `00 System` (hidden) | Wordmark, Chip, Liste 8, Statement (old MODULE slide, which blocks variants). 18 rental icons. |
| `00 Bibliothek` (hidden) | **The library.** So gehts (usage) · Basis · Fakten · Bild und Marke · Listen · Farbfeld |
| `01 Brand-Kit`, `02 Studio`, `03 Kollektion` | The old decks, still in the grid style. They are to be rebuilt from the templates. |
| `04 Vorlagen · Website` | 21 templates, V01–V21. Start every new slide here. |
| `Explorations (verworfen)` (hidden) | Rejected samplers. Leave them alone. |

## Slide geometry

- **Slide:** 1920 × 1080.
- **Page edge:** content starts at x 11 (`page-pad`); full width is 1898.
- **Label column:** 492 wide (`label-col`), so content starts at x 503. This is the website's 1fr : 3fr split from `Facts.tsx`.
- **Header:** y 11, or y 122 under the cropped wordmark.
- **Cropped wordmark:** 1898 × 209 at y −112. At y 11 it sits uncropped.
- **Bottom-anchored text:** list and statement blocks end at y 1069.
- **Footnote:** Body/L, x 1198, w 700, bottom at y 1069.

## Tokens

### `UTO / Color`

| Token | Value | CSS | Use |
|---|---|---|---|
| `ink` | #0A0A0A | `var(--color-ink)` | text, rules, dark slides |
| `paper` | #FFFFFF | `var(--color-paper)` | white slides |
| `ground` | #A9A9A6 | `var(--color-ground)` | grey slides. The contact page uses `#b9b9b9` via a page-specific `--color-paper` override. |
| `ink-soft` | #2C2C2A | `var(--color-ink-soft)` | list items, form labels |
| `muted` | #6B6B68 | `var(--color-muted)` | section numbers, subtitles |
| `chip` | #111111 | `var(--color-chip)` | chip and number fields |
| `chip-label` | #FFFFFF | `var(--color-chip-label)` | text on chips |
| `chip-active` | #8C8C89 | `var(--color-chip-active)` | active chip |
| `paper-alt` | #EEEEEE | `var(--color-chip-fill)` | light chips |
| `line` | #E4E4E0 | `var(--color-line)` | rare light rules |
| `caption` | #4E5052 at 72 % | `var(--color-caption)` | image caption pill |
| `field` | #2B4C8C | (none) | Uto Kobalt, used only for covers and breaks in decks, and as the haze of one 3D scene on the website |
| `field-ink` | #0A0A0A | (none) | text on field |

### `UTO / Space`

| Token | Value | Source |
|---|---|---|
| `page-pad` | 11 | `--page-pad` (upper clamp) |
| `chip-gap` | 4 | chip rows, `SiteHeader` / `Facts` `--gap` |
| `fact-gap` | 14 | text to number chip in a fact line |
| `line-gap` | 8 | between fact lines |
| `block-gap` | 44 | between fact blocks |
| `label-col` | 492 | 1fr column of the 1fr : 3fr fact grid |

### Website spacing and type (`src/styles/global.css`)

The website sets every size from these custom properties. Don't write a font size, a colour or a top margin into a component stylesheet; add a token here first if one is missing.

| Token | Value | Use |
|---|---|---|
| `--type-display` | clamp(2.6rem, 7vw, 6rem) | section numbers and titles (deck: Heading/1) |
| `--type-manifesto` | clamp(1.5rem, 3.4vw, 2.4rem) | fact lines, the Beteiligte list, closing statements (deck: Heading/2) |
| `--type-lead` | clamp(1.35rem, 2.4vw, 1.8rem) | form fields, the address |
| `--type-title` | clamp(1.05rem, 1.6vw, 1.4rem) | Impressionen names, lightbox bar (deck: Body/L) |
| `--type-chip` | 0.8125rem | every chip, form status |
| `--type-small` | 0.75rem | footer, notes |
| `--space-chip` | 4px | between chips in a row |
| `--space-top` | clamp(28px, 6vh, 64px) | header chip row to the page's first block, and above the footer |
| `--space-section` | clamp(48px, 10vh, 120px) | between the big blocks of a page |

Every page's `<main>` carries `.page` (the padded, screen-high column) plus its own class. A chip is always the global `.chip`; the active chip keeps the resting width so the nav holds its shape from page to page.

### `UTO / Type`

`font/family` is set to "Arimo", which stands in for Helvetica Neue because the plugin API can't load Helvetica Neue. **Switch it to "Helvetica Neue" in Figma desktop** and every style follows. `font/weight/regular` and `font/weight/bold` hold the weights. The `size/*` variables feed the styles.

## Text styles

| Style | Size | Weight | Line height | Tracking | Use |
|---|---|---|---|---|---|
| `Statement` | 192 | Regular | 100 % | −3 % | single-statement slides, Kapitel titles |
| `List/6 Zeilen` | 136 | Regular | 104 % | −2 % | lists of up to 6 rows |
| `List/8 Zeilen` | 104 | Regular | 104 % | −1.5 % | lists of up to 8 rows, table of contents, cover title |
| `Heading/1 Regular` | 96 | Regular | 94 % | −2.5 % | section head (Abschnitt Kopf) |
| `Heading/2 Regular` | 56 | Regular | 100 % | −1.5 % | fact lines, form labels, names list |
| `Body/L` | 28 | Regular | 130 % | −0.5 % | footnotes, image-row titles, glyph labels |
| `Body/M` | 20 | Regular | 135 % | 0 | captions, glyph details |
| `Label/M` | 16 | Bold, uppercase | 120 % | 4 % | chips, buttons |
| `Label/S` | 13 | Regular, uppercase | 120 % | 6 % | small notes |

If a text needs an off-ramp size (e.g. the 620 px "Aa" on V18), apply the nearest style, set the size, and then re-bind `fontFamily` and `fontStyle` to the variables. Do this rarely.

The Slides theme defaults (Title, Header 1–3, Body 1–3, Note) are unused. Don't use them.

## Components

All components are in `00 Bibliothek`, apart from the first five rows, which sit on `00 System`. Component names and copy are German.

| Component | Variants / properties | Use |
|---|---|---|
| **Wordmark** `4:7` | none | UTO outlined from UTO Variable (wght 100, wdth 100, CONT 50), ratio 9.07 : 1. Scale freely; recolour only to ink, paper or Kobalt. |
| **Chip** `4:21` | Tone = Dark / Light / Field · `Label` | a black field with a white uppercase label (website `.chip`) |
| **Liste 8 / Website** `17:539` | `Heading`, `Items` (one per line) | big list, 8 rows, bottom-anchored. Place at x 11, y 60. |
| **Liste 6 / Website** `20:547` | `Heading`, `Items` | big list, 6 rows |
| **Statement / Website** `17:542` | `Statement` | one sentence at 192, bottom-anchored |
| **Kopfzeile** `31:765` | Ton = Dunkel / Hell · exposed chips Marke, Deck, Aktion, Seite | header chip row on every slide. Use Dunkel on grey or white, Hell on black. |
| **Zahl** `31:766` | `Wert` | number in a chip at line size (website `.facts-num`) |
| **Faktenzeile** `32:795` | Aufbau = Text zuerst / Zahl zuerst · `Text` · `Zahl 1–3 zeigen` · `Text zeigen` · `Nachsatz` + `Nachsatz zeigen` | one fact line; wraps when long. "Zahl zuerst" handles lines like "Mo – Fr jeweils 9:00 – 18:00 Uhr". |
| **Faktenblock** `32:796` | label chip · **slot** `Zeilen` | a label chip in the label column with fact lines beside it. Add or delete lines inside the slot. Stack blocks with `block-gap`. |
| **Abschnitt** `32:829` | Grösse = Kopf (96) / Liste (104) / Kapitel (192) · `Nummer`, `Titel` | grey number in the label column, title from x 503 (website `.facts-head`) |
| **Bildlegende** `31:768` | `Text` | translucent caption pill on an image |
| **Bildreihe** `33:769` | `Titel`, `Untertitel` · images Bild 1–3 | a row as on /impressionen: rule, name and subtitle on the left, three 3:2 images on the right. Replace images by fill. |
| **Glyphe** `33:790` | `Icon` (swap among the 18 rental icons) · `Label` · `Detail` + `Detail zeigen` | rental glyph with a label |
| **Farbfeld** `33:810` | Chips = Hell / Dunkel | colour band, 384 × 1080. Set the fill to a token. |
| **Formularfeld** `31:778` | Höhe = Einzeilig / Mehrzeilig · `Label` | big label with a line under it, as on /kontakt |
| **Absenden** `31:770` | `Label` | wide black submit button |
| **Icon / Miete · Raum · Zugang / …** `7:799`–`7:899` | none | 18 rental icons, 160 × 100. Scale with `rescale()`, not `resize()`. |

Retired, kept only for the old decks: `Alt / Meta Bar`, `Alt / Rail`, `Alt / Row / Index`, `Alt / Row / Fact`, and the text styles `Alt/Display/*`, `Alt/Heading/1–3`, `Alt/Numeral`. Don't use them. Delete them once decks 01–03 are rebuilt.

## Templates (`04 Vorlagen · Website`)

| # | Name | Slide | Built from |
|---|---|---|---|
| V01 | Titel | `22:534` | Wordmark, Kopfzeile + nav chips, hero image, Bildlegende |
| V02 | Inhalt | `22:561` | Abschnitt Liste × 8 |
| V03 | Kapitel | `22:586` | Abschnitt Kapitel |
| V04 | Statement unten, grau | `22:598` | Wordmark cropped, Statement / Website |
| V05 | Statement oben, weiss | `22:614` | Statement text |
| V06 | Statement, schwarz | `22:625` | Kopfzeile Hell |
| V07 | Liste 8 | `23:576` | Liste 8 / Website |
| V08 | Liste 6 | `23:589` | Liste 6 / Website |
| V09 | Fakten | `23:602` | Abschnitt Kopf, Faktenblock × 4 |
| V10 | Preise | `23:651` | Abschnitt Kopf, Faktenblock, booking chips |
| V11 | Bild gross | `23:694` | full-bleed image, chip caption |
| V12 | Bildreihen | `23:706` | Bildreihe × 3 |
| V13 | Bild und Text | `24:614` | half image, text, Faktenzeile |
| V14 | Grundriss | `24:632` | vector floor plan with chip labels |
| V15 | Glyphen | `24:666` | Glyphe × 18 |
| V16 | Wortmarke | `24:770` | Wordmark, Faktenblock |
| V17 | Farbe | `24:807` | Farbfeld × 5 |
| V18 | Schrift | `24:841` | "Aa" specimen, Faktenzeile × 5 |
| V19 | Anfahrt | `25:716` | Glyphe with detail × 5, address |
| V20 | Kontakt | `25:761` | names list, Formularfeld × 5, Absenden |
| V21 | Lookbook | `25:790` | 2 × 3 image grid (loose, one-off) |

**Making a slide:** duplicate a template into the deck's row. Change Deck and Seite in the Kopfzeile, then edit the instance properties. Don't detach.

## Brand rules

- **Wordmark:** runs edge to edge, 11 px from the page edge, with the chip row 10 px below (`SiteHeader` `margin-top`). It is at least 32 px high on screen, the smallest size on the website (`Logo.tsx`: font-size clamp minimum 40 px × line-height 0.8). Don't stretch, rotate or recolour it by hand. Only the UTO Variable width axis changes its shape.
- **Opening:** the first page of a visit opens in 2.9 s: on an empty white screen U, T and O slide up from behind their baseline in the middle of the screen, collapse to nothing one after the other, then grow down out of the top edge in the wordmark's own place while the page opens from the middle line of the screen, up and down at once. The curves are steep on purpose (hang, then snap). It plays once per browser tab session, never on page switches (they keep the transition reel), reloads, a visit that starts on `/studio-3d/`, or under reduced motion; the first key press or scroll calls it off, and a page that takes longer than 1.5 s to load skips it. The timeline is `src/components/home/opening.ts`, driven from `Logo.script.ts`; the covers and the 2 s fail-safe are in `global.css`, the gate is a head script in the frontend layout.
- **Colour:** monochrome. Uto Kobalt (`field`) appears only on deck covers and breaks, never in website layout.
- **3D scenes:** the one exception to monochrome. A rendered 3D or motion scene may carry one saturated colour field, Kobalt included, and the page around it takes that colour for as long as the scene shows. The model itself stays a grey card maquette; colour comes from the haze and the lamps. `/studio-3d/` has three: Tag `#A9A9A6`, Shooting `#2B4C8C`, Event `#6A6134` (`src/components/studio-3d/scenarios.ts`). These are scene colours, not tokens. Don't use them for chips, type or backgrounds elsewhere.
- **Chips that act:** a chip that is a call to action and a link carries an arrow after its label (`ChipLink.tsx`): → to a page of this site, ↗ when it leaves the site (another site, the mail app), ↓ for a download. Navigation stays plain: every chip in the header, the phone menu and the footer, and the section nav. Chips that end something carry the close mark (`CloseIcon.tsx`).
- **Title and button:** a section title and the button below it never read the same. The title names the topic ("Buchung"), the button says what happens ("Jetzt anfragen"). The CMS refuses an Information section whose link repeats its title.
- **Type:** Helvetica Neue Regular for almost everything. Bold appears only in uppercase labels.
- **Glyphs:** the set is fixed at 18 rental glyphs (Miete, Raum, Zugang). Equipment is named in text, not drawn.
- **Images:** credit real client work to its photographer. Label generated imagery once per deck: "Bilder: generierte Konzeptstudien". Never present generated garments as products.
- **Copy:** German on every surface, including the footer, image captions and interface words ("Rundgang", "Bild 2 von 6"). Swiss spelling ("ss", never "ß"). Keep it short and concrete. No em dashes, no puffery, no "nicht nur … sondern auch". Sentence case; uppercase comes only through the Label styles.
- **Facts:** Shooting-Fläche L 7 m · B 7 m · H 5.7 m; Ganzes Studio L 14 m · B 7 m · H 2.7 m. Rates excl. MWST: Ganzer Tag (10 h) CHF 850 · Halber Tag (4 h) CHF 550 · Zusätzliche Stunde CHF 150 · Styling-Raum CHF 100. Mo – Fr 9:00 – 18:00 Uhr.

## Working on the file with agents

- Load the skills `figma:figma-use` and `figma:figma-use-slides` before any `use_figma` call. Add `figma:figma-generate-library` when you change components.
- `get_metadata` and `get_libraries` don't work on Slides files. Inspect with read-only `use_figma` scripts and `node.screenshot()`.
- Append a node to its parent **before** setting x and y. Otherwise it lands 240 px off.
- Older slides are wrapped in `MODULE` nodes. `combineAsVariants` fails there but works on the `00 Bibliothek` slides. `figma.getSlideGrid()` is stale; walk `SLIDE_GRID → SLIDE_ROW → (MODULE →) SLIDE` instead.
- A comma inside a variant value breaks the component set.
- Set `clipsContent = false` on text-bearing component frames. At line-height 100 % the descenders otherwise get clipped.
- When removing nodes in a loop, check `!node.removed` before reading positions.
- A failing `use_figma` script rolls back as a whole, so fix it and rerun.
- Upload images with `upload_assets` (nodeIds), then `curl -F file=@…` to each `submitUrl`. Reuse placed images by `imageHash`.

## Open items

- Rebuild decks 01–03 from the templates. Then delete the `Alt` components and styles, and archive the old rows.
- `src/assets/studio/grundriss.png` is labelled 12.5 × 6.5 m, which contradicts `studio.ts` (7 × 7 m / 14 × 7 m). Fix the image.
- Switch `font/family` to Helvetica Neue in Figma desktop.
- V21 Lookbook is still loose. Make it a component if a second lookbook slide is needed.

## Changelog

- **2026-12-10:** The homepage hero photo is never flatter than 21:9 (it was 360 px tall on short, wide windows, about 4:1). On such windows the photo runs past the first screen and the "Studio Tour starten" cue stays at the bottom of the screen until the photo's own bottom arrives. The floor plan is off /information/ until the corrected drawing exists (the old one is labelled 12.5 × 6.5 m); the section is titled "Ausstattung". No token or Figma change.
- **2026-12-10:** New opening for the first page of a visit: the wordmark's letters slide in on an empty white screen, collapse, and grow back in the header while the page opens from the middle of the screen (2.9 s, once per tab session, skipped under reduced motion; see Brand rules). No token or Figma change.
- **2026-12-10:** Call-to-action chips carry an arrow (→ on site, ↗ off site, ↓ download) through the new `ChipLink`: the fact-sheet links, "Studio Tour starten", "Mehr Informationen" and the AGB download. Navigation chips stay plain. The link chips in the fact sheet are set at the fact lines' size (`.facts-links`), like the tour cue. The Information section "Jetzt anfragen" is now titled "Buchung", so the title no longer repeats the button below it; the CMS rejects such a repeat. The booking section offers "Jetzt anfragen" and contact@studio-uto.ch; the Instagram chip is gone there. No token or Figma change.
- **2026-12-08:** Phones (≤ 720 px) get a menu. The header is one row, "STUDIO UTO" left and "Menü" right; "Menü" opens a grey `ground` sheet that rises from the bottom, with the date, the pages flush left at display size (the current page on a white field) and the socials as chips. Chips that end something ("Schliessen", "Studio Tour beenden") carry a thin close mark (`CloseIcon.tsx`). The footer drops the e-mail and the street, and its labels lose the checker strip. No token or Figma change.
- **2026-11-20:** The 3D film is the "Studio Tour": the hero cue reads "Studio Tour starten", the way out is the chip "Studio Tour beenden" top right, and "Studio Tour" is a chip in the footer. The scenes are Tag, Abendsonne, Shooting (the blacked-out room with a film set, seen from the east) and Event (one long table with twelve seats). The tour is one screen and does not scroll; the footer steps aside while it shows. No token or Figma change.
- **2026-11-19:** The homepage is now `StudioSheet`: the hero photo, then one or two lines from each /information/ section at title size, section titles as black chips, in up to three columns, one "Alle Informationen" chip, and the other five photos in one flush block. `StudioGallery` and the chrome intro with fact labels are gone from the homepage; the chrome U is the footer. No Figma change.
- **2026-11-19:** `/studio-3d/` is now a film to click through: the studio as a grey card maquette under baked light, in four light scenes, picked with large chips. The model turns on drag. New brand rule "3D scenes": a rendered scene may carry one colour field, and the page takes it while the scene shows. Everything else stays monochrome. No Figma change.
- **2026-11-19:** The homepage hero photo leads into the 3D film. A click opens the photo's frame to the screen; the model stands behind it, seen from where the photo was taken, and the camera backs out to the film's first shot while the photo turns grey and fades. The photo is not retouched towards the model and the model is not coloured towards the photo: the hand-over is the photo becoming grey card. Scene chips sit bottom right under the model with an arrow at either end. No token or Figma change.
- **2026-11-19:** The footer on every page (Kontakt included) is now the chrome U on a shorter stage, its chips the site's pages, Instagram, Jetzt anfragen, the e-mail and the street, above the two small lines. The header nav reads Studio, Information, Impressionen, Equipment, Kontakt. No Figma change.
- **2026-11-19:** The homepage hero is now `StudioGallery`: the first studio photo edge to edge, filling the rest of the first screen, and the other five stepping down the page below it without captions. All six open the Lightbox. The "Rundgang" pill and the corner marks are gone. No Figma change.
- **2026-11-09:** Website consistency pass. New CSS tokens for the type scale, spacing, `ground`, `ink-soft` and `caption`; all pages share the `.page` shell and the same gap under the header. The homepage fact labels are now the global chip. The active nav chip no longer widens. Footer, "Rundgang", "für" and the Impressionen closing statement are German. No Figma change.
- **2026-10-29:** Facts moved from `src/lib/*.ts` into Payload CMS ([ADR 0003](adr/0003-payload-cms-on-nextjs.md)). The website tokens and components are unchanged.
- **2026-10-01:**
  - Three decks were built in the grid style, then templates V01–V21 in the website style.
  - Library row `00 Bibliothek` with 12 components; templates rebuilt from instances.
  - Tokens added: `chip-active`, `caption`, and the website space tokens. Grid space tokens deleted.
  - Grid components and styles retired to `Alt`.
  - Wordmark rules now come from `Logo.tsx` and `SiteHeader.tsx`.
  - Published the shareable design system page (artifact 5vtMAX3ixK4L7cjR959BrW).
