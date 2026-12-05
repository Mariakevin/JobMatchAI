---
name: JobMatchAI
description: Internship eligibility and fit, audited — a deterministic decision-support case file.
colors:
  registrar-blue: "#1f4fd8"
  registrar-blue-deep: "#1a44bb"
  registrar-ink: "#17356b"
  registrar-wash: "#e9eefc"
  bond-paper: "#f8f7f3"
  sheet-white: "#ffffff"
  sheet-tint: "#efede6"
  sheet-shade: "#e4e1d7"
  press-ink: "#111315"
  press-ink-soft: "#3a4048"
  press-ink-muted: "#5c636e"
  filing-grey: "#d6d3ca"
  control-border: "#8a8f98"
  pass-green: "#0b6b3f"
  pass-wash: "#e7f3ec"
  pass-line: "#a9d3bb"
  warn-amber: "#8a4b00"
  warn-wash: "#fbf0da"
  warn-line: "#e8c88e"
  fail-red: "#b42318"
  fail-wash: "#fde8e6"
  fail-line: "#efb4ae"
  info-blue: "#1a4fa0"
  info-wash: "#e7effb"
  unknown-slate: "#4a5160"
  unknown-wash: "#ecebe6"
  unknown-line: "#c3c2ba"
typography:
  display:
    fontFamily: "IBM Plex Sans, system-ui, Noto Sans, Liberation Sans, DejaVu Sans, sans-serif"
    fontSize: "3rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "IBM Plex Sans, system-ui, Noto Sans, Liberation Sans, DejaVu Sans, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "IBM Plex Sans, system-ui, Noto Sans, Liberation Sans, DejaVu Sans, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "IBM Plex Sans, system-ui, Noto Sans, Liberation Sans, DejaVu Sans, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "IBM Plex Mono, ui-monospace, Noto Sans Mono, Liberation Mono, DejaVu Sans Mono, monospace"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.08em"
  label-sm:
    fontFamily: "IBM Plex Mono, ui-monospace, Noto Sans Mono, Liberation Mono, DejaVu Sans Mono, monospace"
    fontSize: "0.5625rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.08em"
  data:
    fontFamily: "IBM Plex Mono, ui-monospace, Noto Sans Mono, Liberation Mono, DejaVu Sans Mono, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "0.01em"
  doc:
    fontFamily: "IBM Plex Serif, Noto Serif, Liberation Serif, DejaVu Serif, serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  hairline: "2px"
  control: "4px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "20px"
  s-6: "24px"
  s-7: "32px"
  s-8: "40px"
  s-9: "48px"
  s-10: "64px"
components:
  button-primary:
    backgroundColor: "{colors.registrar-blue}"
    textColor: "{colors.sheet-white}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.registrar-blue-deep}"
  button-secondary:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.press-ink}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.registrar-ink}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.fail-wash}"
    textColor: "{colors.fail-red}"
    rounded: "{rounded.control}"
    padding: "0 14px"
    height: "44px"
  analyze-cta:
    backgroundColor: "{colors.registrar-blue}"
    textColor: "{colors.sheet-white}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "46px"
  input:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.press-ink}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "44px"
  check-pill:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.press-ink}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "44px"
  card:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.press-ink}"
    rounded: "{rounded.control}"
    padding: "20px"
  nav:
    backgroundColor: "{colors.bond-paper}"
    textColor: "{colors.press-ink}"
    height: "64px"
  status-stamp-pass:
    backgroundColor: "{colors.pass-wash}"
    textColor: "{colors.pass-green}"
    rounded: "{rounded.hairline}"
    padding: "2px 7px"
---

# Design System: JobMatchAI

## Overview

**Creative North Star: "The Advisor's Case File"**

JobMatchAI looks like the working file of a careful career advisor: warm paper, press-black ink, ruled columns, index labels, evidence slips, and rubber stamps. The interface is calm and exacting rather than loud. Its authority comes from visible structure — numbered sections, hairline ledgers, monospace labels, quoted source text — not from decoration or brand flourishes. An advisor should feel that every claim on screen has a place in the file and a reason to be there.

The density is high but ordered. Content is packed into ruled ledgers and compact cards, yet each block is separated by a real rule or a paper-tone step, so the eye can walk the page column by column. Warm paper and a single registrar-blue accent keep the dense record from feeling clinical. Depth is tactile: sheets sit on sheets, controls press down by a pixel, and emphasis is a hard offset rather than a soft glow.

The system must not drift into a gamified applicant tracker. No streaks, badges-as-rewards, confetti, mascot voices, or playful progress celebration. The product is decision support for a real decision; its tone stays plainly institutional, and its visual energy stays in the typography, rules, and evidence.

**Key Characteristics:**
- Warm bond-paper ground with white sheets and a strict press-ink rule system.
- One structural accent (Registrar Blue) used for action, selection, and focus — never decoration.
- Three typographic voices: sans for interface, mono for labels and data, serif italic for quoted evidence.
- Ruled ledgers, index numbers, and rubber-stamp statuses instead of generic cards and badges.
- Tactile, mechanical interaction: 2–4px radii, 1px control borders, a 1px press, hard-offset lift.
- Dense but airy: a 4/8/12/16/20/24/32/40/48/64 spacing rhythm, 1180px shell, 44pt touch targets.

## Colors

A warm-paper neutral field with press-black text and exactly one blue accent, plus a reserved status palette for outcomes.

### Primary
- **Registrar Blue** — The only structural accent. Used for primary actions, active tab underlines, selected check-pill fills, focus rings, index marks, and the kicker rule. Its job is to mark "this is the thing to act on or the thing currently chosen."
- **Registrar Blue Deep** — Hover state for solid blue actions. Never used as a resting fill.
- **Registrar Ink** — Darkened blue for text that must read as blue but stay legible on paper: ghost-button labels, disclosure icons, small index numbers.
- **Registrar Wash** — The blue-tinted selection field: checked pills, hovered upload zones, text selection, focus glow. It is a background, never a border colour on its own.

### Neutral
- **Bond Paper** — The page ground. The app reads as a physical document surface, not a white screen.
- **Sheet White** — Cards, inputs, and ledger rows that sit on top of the paper.
- **Sheet Tint** — Secondary fills: table headers, card headers, snapshot rules, disclosure bars.
- **Sheet Shade** — Hover/pressed fill for icon buttons, disclosures, and quiet controls.
- **Press Ink** — Primary text, strong rules (2px section and header rules), and offset shadows.
- **Press Ink Soft** — Body copy inside cards, values in ledgers, secondary statements.
- **Press Ink Muted** — Metadata, helper text, indices, and labels that should recede.
- **Filing Grey** — Every 1px hairline: card borders, ledger row rules, dividers, footer rules.
- **Control Border** — The darker 1px border reserved for interactive controls (inputs, selects, buttons, check pills) so they read as operable rather than decorative.

### Status
Status colour is a vocabulary, not a decoration: green, amber, red, blue, and slate each mean a specific outcome and appear only with their matching wash and line.

- **Pass Green / Pass Wash / Pass Line** — Formal eligibility met, demonstrated skills, positive practical fit.
- **Warn Amber / Warn Wash / Warn Line** — Caution, listing risk, provisional or partial fit.
- **Fail Red / Fail Wash / Fail Line** — Formal ineligibility, confirmed gaps, hard practical conflicts.
- **Info Blue / Info Wash** — Neutral explanations, provenance, and informational notices.
- **Unknown Slate / Unknown Wash / Unknown Line** — Missing information. Unknown is deliberately quiet: it must never look like a failure.

### Named Rules
**The One Blue Rule.** Registrar Blue covers at most a tenth of any screen. It marks action, selection, focus, and the section index — nothing else. If a surface needs visual interest, add structure (a rule, an index, a label), not blue.

**The Status-Only Colour Rule.** Green, amber, red, and their washes are reserved for outcomes and risks. They never appear as decorative accents, hover tints, or brand moments.

**The Paper-Not-White Rule.** The page ground is Bond Paper. Pure white is only for a sheet that sits on top of it. A screen of flat white is off-system.

## Typography

**Display Font:** IBM Plex Sans (with system sans fallbacks)
**Body Font:** IBM Plex Sans (with system sans fallbacks)
**Label/Data Font:** IBM Plex Mono (with monospace fallbacks)
**Evidence Font:** IBM Plex Serif (with Noto Serif / Liberation Serif fallbacks)

**Character:** A single humanist sans carries the interface; monospace supplies the bureaucratic layer of labels, indices, counts, and figures; serif italic appears only when the interface quotes a posting. The pairing reads as a well-set office document — precise, slightly technical, and warm enough to read for long sessions.

### Hierarchy
- **Display** (600, 3rem / 48px at desktop, 2.25rem at ≤1080px, 2rem at ≤768px, line-height 1.15, tracking -0.035em): The hero H1 only. It is the one place the file raises its voice.
- **Headline** (600, 1.375rem / 22px, line-height 1.3, tracking -0.01em): Section headings and dialog titles.
- **Title** (600, 1rem–1.125rem, line-height 1.3): Card titles, role labels, editor block titles.
- **Body** (400, 0.875rem / 14px, line-height 1.55): Default interface copy. Long prose is capped near 56–72ch.
- **Label** (mono, 500, 0.6875–0.75rem, tracking 0.06–0.12em, uppercase): Field labels, eyebrows, section indices, table headers, snapshot keys. This is the system's signature voice.
- **Data** (mono, 400, 0.8125rem, tabular numerals, tracking 0.01em): Scores, counts, codes, dates, and any column that must align vertically.
- **Evidence** (serif italic, 0.8125rem, line-height 1.45): Quoted posting excerpts in ledgers, risk items, and condition rows — always the actual source text, never paraphrase.

### Named Rules
**The Mono-Eyebrow Rule.** Every structural label is monospace, uppercase, 9–12px, with 0.06–0.12em tracking. Mono never carries body copy, button labels at length, or paragraph text.

**The Serif-Evidence Rule.** Serif italic means "this is quoted from the posting." It is never used for interface copy, emphasis, or decorative pull-quotes.

**The Aligned-Figures Rule.** Any number that sits in a column or is compared against another number uses the mono face with tabular numerals. Proportional figures in ledgers are a defect.

## Layout

A single 1180px shell centres the document. Horizontal padding steps down with the viewport: 32px desktop, 24px at ≤1080px, 20px at ≤768px, 16px at ≤560px. The page is a vertical stack of numbered sections separated by a 2px Press Ink rule and a mono index label.

The sticky site header is 64px tall and shares the Bond Paper ground, separated by a 1px rule. A scroll padding of 80px keeps anchored section headings clear of it.

The hero is a two-column grid (1.15fr text / 0.85fr specimen) with a 280px minimum height, collapsing to one column at 900px; the specimen hides below 900px. The profile workspace is a 1.35fr / 0.65fr grid (editor / snapshot) that also collapses at 900px. Workspace sections use 48px of top padding (40px below 900px).

Ledgers are CSS grids with fixed first columns and a flexible reason column: the conditions ledger uses 150px / 86px / 138px / 1fr / 32px, and below 768px it drops its header row and restacks into a two-column layout, adding label prefixes ("Operator", "Value") so no data loses its name. The eligibility ledger uses 138px / 150px / 170px / 1fr and scrolls horizontally rather than crushing columns.

The results summary is a four-column ruled strip that becomes 2×2 at 900px. Filter tabs scroll horizontally with momentum on touch. Comparison tables keep a sticky header row and a sticky first column inside a dialog capped at 86vh (90vh on mobile).

Spacing has one rhythm: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Card padding is 20px (16px at ≤560px); section gaps are 16–20px; list gaps are 8–12px. Interactive controls are at least 44px tall, with 32px icon buttons expanding their hit area to 44pt via a pseudo-element.

## Elevation & Depth

Depth is tactile rather than atmospheric. The system is flat at rest and lifts like paper: tonal sheet steps separate layers, 1px Filing Grey hairlines divide content, 2px Press Ink rules mark structure, and the strongest lift is a hard offset shadow that reads as a physical sheet sitting slightly off the page. Soft shadow exists for one job only — floating a modal above the document.

The incumbent implementation applies the hard offset to the hero specimen card and the primary Analyze CTA. That offset is the system's elevation signature: extending it to another primary action or another physical artefact is in-system; replacing it with diffuse SaaS elevation is not.

### Shadow Vocabulary
- **Sheet lift** (box-shadow: 6px 6px 0 Press Ink): The hero specimen only — a card physically resting on the page.
- **Action lift** (box-shadow: 4px 4px 0 Press Ink): The Analyze CTA at rest; 5px on hover, 2px while pressed.
- **Overlay lift** (box-shadow: 12px 32px -8px, 18% ink, plus a 2px/6px ambient layer): The comparison dialog, and nothing else.
- **Hairline lift** (box-shadow: 1px 2px at 6% ink): Available for a sheet that needs the faintest separation; the system prefers a rule instead.

### Named Rules
**The Paper-Stack Rule.** Lift is a hard offset in Press Ink that makes a sheet look physically raised. Diffuse glows, long soft shadows, and coloured shadows are off-system.

**The Press-Down Rule.** Every pressable control answers with a mechanical 1px shift (translateY(1px) on :active). An offset-shadow control collapses its shadow toward 2px instead of moving the sheet.

**The One-Overlay Rule.** Only true overlays (the comparison dialog) get soft elevation. Content that lives on the page never floats.

## Shapes

The form language is stationery: near-square corners, thin strokes, and straight edges. Radii are limited to a 2px hairline and a 4px control radius — enough to soften a corner without reading as a rounded SaaS card. There are no pills, blobs, or large-radius containers.

Borders do the structural work: 1px Filing Grey for hairlines, 1px Control Border for interactive controls, 2px Press Ink for section rules, card ledgers, and the dialog frame, and 1px dashed Control Border for drop zones and "add another" affordances.

Rotation is reserved for physical paper artefacts: the hero specimen (-1.2deg), its backing sheet (4deg), the specimen stamp (-2deg), and result stamps (-1.5deg). Rotation never appears on functional containers, buttons, or inputs.

Stamps are square-cornered bordered labels with a 2px radius and mono or small-caps text; they are status marks, not badges. Index numbers are square bordered boxes (24px) with a tint fill.

### Named Rules
**The Straight-Edge Rule.** Corners stay at 2px or 4px. If a surface feels too sharp, add a rule or a tonal step — do not increase the radius.

**The Physical-Rotation Rule.** Tilt only things that could be a real object on a desk (a specimen sheet, a rubber stamp). Controls and containers remain orthogonal.

## Components

### Buttons
- **Shape:** 4px control radius, 1px Control Border, 44px minimum height, 8px internal gap, 13px/500 sans label.
- **Primary:** Registrar Blue fill, white text, Press Ink border. The single strongest action on a screen.
- **Hover / Focus:** Primary darkens to Registrar Blue Deep; secondary shifts to Sheet Tint with a darker border; ghost gains Registrar Wash. Focus is a 2px Registrar Blue outline with a 2px offset. Press: 1px downward shift.
- **Secondary / Ghost / Danger:** Secondary is Sheet White with a Control Border; ghost is borderless Registrar Ink for tertiary actions; danger uses Fail Wash with Fail Red text and border. All share the 44px floor; the small variant steps to 36px only inside dense rows.
- **Analyze CTA (signature):** 46px tall, 2px Press Ink border, Registrar Blue fill, 4px hard offset; hover lifts to 5px and shifts -1px; press collapses to 2px. This is the one button allowed to sit physically above the page.

### Chips
- **Check pills:** 44px tall, 4px radius, Control Border. Checked state fills Registrar Wash, darkens the border to Press Ink, and fills the 16px checkbox with Registrar Blue. The native input is visually hidden but keeps focus.
- **Tags:** 26px tall, 2px radius, 1px rule, mono label + mono value. Status variants add the matching wash/line pair.
- **Status stamps:** 2px radius, 1–2px border, 11px label with an icon, in a pass/warn/fail/info/unknown tint. Stamps are read-only marks; they are never buttons.

### Cards / Containers
- **Corner Style:** 4px.
- **Background:** Sheet White on Bond Paper; headers use Sheet Tint.
- **Shadow Strategy:** Flat by default; see Elevation. Only the specimen and Analyze CTA carry hard offsets.
- **Border:** 1px Filing Grey; 2px Press Ink for ledger and section rules.
- **Internal Padding:** 20px (16px at ≤560px); role-card headers 10px vertical / 16px horizontal.

### Inputs / Fields
- **Style:** Sheet White, 1px Control Border, 4px radius, 44px minimum height (96px textarea), 14px sans value, 11px mono uppercase label above.
- **Focus:** Registrar Blue border plus a 2px Registrar Wash glow and a 2px Registrar Blue outline at 2px offset.
- **Error / Disabled:** Field errors use Fail Red at 12px; disabled controls drop to 48% opacity with a not-allowed cursor. Helper text stays Muted.

### Navigation
- **Style:** A 64px sticky Bond Paper bar with a 1px rule, a 26px square blue brand mark with mono initials, a 16px/600 wordmark, and a mono tracking-wide meta line with a 6px blue square. Right-aligned actions wrap on narrow screens; the brand link keeps a 44px hit area.
- **States:** Links inherit ink and rely on the global 2px focus ring; there is no hover underline in the header. Section navigation is index-based rather than a pill nav.
- **Mobile:** The meta line truncates at 560px; actions wrap rather than collapse into a hamburger.

### Ledgers and Tables (signature)
The eligibility checklist, conditions ledger, skill-evidence table, and comparison table are the product's signature components. They are ruled grids, not floating cards: Sheet Tint headers in 9px mono uppercase, 1px row rules, a 3px status colour on the left edge of outcome rows, serif italic for quoted evidence, and horizontal overflow with a sticky header (and sticky first column in comparison) rather than squeezed columns. Below 768px, ledger rows restack and inject mono field labels so the columns remain legible.

## Do's and Don'ts

### Do:
- **Do** keep Registrar Blue to action, selection, focus, and section indices — at most a tenth of the screen.
- **Do** separate surfaces with a 1px Filing Grey rule or a 2px Press Ink rule before reaching for a shadow.
- **Do** set every structural label in mono uppercase with 0.06–0.12em tracking, and every column of figures in tabular mono.
- **Do** quote posting text in IBM Plex Serif italic, verbatim, with its source nearby.
- **Do** keep controls at 44pt and give every press a 1px mechanical response.
- **Do** reserve hard-offset lift for physical artefacts and the primary action; keep 2–4px radii and square stamps.
- **Do** let Unknown look quiet (slate/wash) and distinct from Fail.

### Don't:
- **Don't** add gamification: streaks, reward badges, confetti, mascots, or celebratory progress animations.
- **Don't** introduce a second accent hue, purple/indigo gradients, glassmorphism, or coloured glow shadows.
- **Don't** use large radii, pill-shaped containers, or floating card stacks; the system is ruled paper, not a modern SaaS dashboard.
- **Don't** use serif for interface copy or mono for paragraphs.
- **Don't** rotate functional controls or containers; tilt only specimen/stamp artefacts.
- **Don't** use status colours decoratively or make a status wash the page background.
- **Don't** express a score's meaning through colour alone; always pair it with the status stamp label and reason.
