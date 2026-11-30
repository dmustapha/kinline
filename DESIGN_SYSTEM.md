# DESIGN_SYSTEM.md: Kinline, "Two Ends"

Formalized on 2026-11-30 from the shipped code. Binding source of every value: `web/app/globals.css` (the `@theme`
block and the `@utility` kit). This file, `brand.json` and `lib/brand.ts` are mirrors, and
`web/test/design-system-parity.design.test.ts` fails the web suite when any of them drifts: the `@theme` block below must
equal the one in globals.css byte for byte, every OKLCH value in `brand.json` must equal its token string exactly, and every
hex anywhere (brand.json, lib/brand.ts, the favicon, the logo) must be the exact OKLCH to sRGB conversion of its token.

## Identity

- **World statement:** two people at dusk holding one cord (proposals-v2/concept-3). The borrower holds one end, the
  backer the other, and the loan hangs between them at its real health. Warm copper ground on the borrower's side, a
  lamp-lit cream side for the backer, a woven gutter between them where the Rescue press sits (`ground-dip`).
- **Accent:** copper, carried by the `--color-sodium` token (the accent role keeps its v2 name so every component
  follows it), `oklch(0.684 0.144 47)` (sRGB `#e07a44`). The borrower's end, the cord and the one thing to press. Hover
  lifts to sodium-bright, press sinks to sodium-deep. Cream (`--color-cream`) is the backer's end and is never an action.
- **Signature element: Two Ends.** The cord object (`web/components/TwoEnds.tsx`): two posts, the 1.5 target, the garnet
  1.25 rescue line and the 1.0 floor; the loan hangs on the cord at its real health, red under the line. With no backer
  the far post is empty and the other end lies on the floor. A dashed emerald ghost shows where one press took it. The
  harbour floats (`web/components/harbour`) still draw the board of every loan on /loans, recoloured through the tokens.
- **Invariant phrase:** "Higher means further from the water."
- **Colour mode:** dark-only.

## Tokens

All colour is OKLCH. Hex values are the exact sRGB conversions (for raster and non-CSS consumers only).

| token | OKLCH | hex | role |
|---|---|---|---|
| `--color-deep` | `oklch(0.144 0.005 18)` | `#0c0909` | the water; the darkest plane |
| `--color-well` | `oklch(0.155 0.007 1)` | `#0f0b0c` | recessed facts, inputs, segmented tracks |
| `--color-ground` | `oklch(0.184 0.009 4)` | `#161112` | the page |
| `--color-sheet` | `oklch(0.226 0.011 28)` | `#211a19` | quiet cards |
| `--color-plate` | `oklch(0.258 0.014 26)` | `#2a2120` | the lifted action surface (one per view) |
| `--color-line` | `oklch(0.28 0.011 27)` | `#2e2726` | hairline borders |
| `--color-line-strong` | `oklch(0.536 0.026 57)` | `#7a6a5f` | control boundaries (3:1) |
| `--color-text` | `oklch(0.939 0.017 68)` | `#f3e9df` | primary text |
| `--color-dim` | `oklch(0.764 0.029 64)` | `#c0afa0` | secondary text |
| `--color-faint` | `oklch(0.642 0.028 60)` | `#9a897c` | meta text |
| `--color-foam` | `oklch(0.835 0.029 69)` | `#d6c6b5` | the 1.0 water line and its label |
| `--color-sodium` | `oklch(0.684 0.144 47)` | `#e07a44` | the lamp, the rope, the primary action, focus ring |
| `--color-sodium-bright` | `oklch(0.749 0.122 49)` | `#ec9566` | hover |
| `--color-sodium-deep` | `oklch(0.503 0.119 45)` | `#9a4a22` | pressed |
| `--color-on-sodium` | `oklch(0.188 0.03 49)` | `#1e0f07` | text on a sodium fill |
| `--color-garnet` | `oklch(0.65 0.146 17)` | `#d9656f` | refusals, under-the-line, TEAM tag (text cut) |
| `--color-garnet-rule` | `oklch(0.585 0.16 19)` | `#c94b55` | the drawn 1.25 rescue line |
| `--color-emerald` | `oklch(0.744 0.088 157)` | `#7cbd96` | the 1.5 target, worked, home |
| `--color-sapphire` | `oklch(0.726 0.055 254)` | `#8fa9c9` | information, rare |
| `--color-cream` | `oklch(0.918 0.029 78)` | `#efe2cf` | the backer's end of the cord, the backer seat title |
| `--color-left` | `oklch(0.198 0.016 33)` | `#1c1311` | the borrower's half of the diptych ground |
| `--color-right` | `oklch(0.195 0.005 355)` | `#171415` | the backer's half of the diptych ground |
| `--color-buoy-red` | `oklch(0.514 0.131 26)` | `#a5433e` | harbour SVG material, never text |
| `--color-buoy-red-edge` | `oklch(0.338 0.086 23)` | `#5c2222` | harbour SVG material, never text |
| `--color-buoy-amber` | `oklch(0.619 0.13 47)` | `#c46a3a` | harbour SVG material, never text |
| `--color-buoy-amber-edge` | `oklch(0.427 0.099 44)` | `#7a3a1c` | harbour SVG material, never text |
| `--color-buoy-green` | `oklch(0.541 0.061 159)` | `#4f7a62` | harbour SVG material, never text |
| `--color-buoy-green-edge` | `oklch(0.382 0.042 159)` | `#2f4a3b` | harbour SVG material, never text |
| `--color-pile` | `oklch(0.309 0.028 36)` | `#3d2b26` | harbour SVG material, never text |
| `--color-pile-edge` | `oklch(0.211 0.015 26)` | `#1f1615` | harbour SVG material, never text |
| `--color-pier` | `oklch(0.29 0.017 6)` | `#33282a` | harbour SVG material, never text |
| `--color-cleat` | `oklch(0.688 0.028 60)` | `#a8978a` | harbour SVG material, never text |
| `--color-rope` | `oklch(0.684 0.144 47)` | `#e07a44` | harbour SVG material, never text |
| `--color-rope-twist` | `oklch(0.583 0.129 45)` | `#b85f33` | harbour SVG material, never text |
| `--color-rope-shade` | `oklch(0.427 0.099 44)` | `#7a3a1c` | harbour SVG material, never text |
| `--color-strand-home` | `oklch(0.697 0.086 157)` | `#6fae88` | harbour SVG material, never text |
| `--color-strand-home-shade` | `oklch(0.604 0.074 158)` | `#5a8f70` | harbour SVG material, never text |
| `--color-qr-ink` | `oklch(0 0 0)` | `#000000` | QR code only (audited exception) |
| `--color-qr-paper` | `oklch(1 0 0)` | `#ffffff` | QR code only (audited exception) |

Legacy aliases, kept only while v1 components migrate (new code must not use them):

| alias | points at |
|---|---|
| `--color-ink` | `--color-ground` |
| `--color-panel` | `--color-sheet` |
| `--color-raised` | `--color-plate` |
| `--color-amber` | `--color-sodium` |
| `--color-amber-bright` | `--color-sodium-bright` |
| `--color-amber-deep` | `--color-sodium-deep` |

- **Type:** Young Serif for display (one weight, 400, never faux-bolded: `font-synthesis: none`), Figtree for prose and
  controls, Spline Sans Mono for numbers, addresses and hashes only.
  Scale in px at 1440: tag 12.5, xs 14, sm 15, base 17 (body, line-height 1.55), lg 20, xl 24, 2xl 34 (the position
  sentence), 3xl 40 (h2), display 60 (h1, line-height 1.04, tracking -0.035em).
- **Radius:** sm 4 (tags, stamps), md 6 (control edge), lg 12 (wells, inputs), xl 20 (sheets, plates). Buttons and chips
  are pills.
- **Layout:** 1296 px max content width, 24 px gutters (16 px on phones), 12 columns. Nav bar 72 px plus a 40 px TEAM
  strip. Landing bands 120 to 130 px apart; no two adjacent bands share a construction.
- **Motion tokens:** eases ink, settle, stamp, bob; durations tap 120 ms, state 220 ms, reveal 600 ms, rail 700 ms, haul
  2200 ms, settle 6000 ms.

### Fonts (what ships)

All three are the Google Fonts latin files (SIL OFL 1.1) cut with fontTools, loaded through `next/font/local` with
`display: swap` and a metric fallback. Every UI string is ASCII.

- Young Serif (static 400) and Figtree (variable, weight axis kept): `pyftsubset
  --unicodes=U+0020-007E,U+00A0,U+00B7,U+2013-2014,U+2018-2019,U+201C-201D,U+2022,U+2026,U+2192,U+2212
  --layout-features='*' --flavor=woff2`: 18,520 B to 12,548 B and 20,184 B to 12,552 B.
- Spline Sans Mono: `wght=400:500`, same unicode list, features `kern,tnum`: 36,528 B to 10,980 B.
- The `@font-face` rules declare that same `unicode-range`, so a character outside it falls back per glyph.

### Ready-to-paste `@theme` (dark; this is the only mode)

The block is copied from web/app/globals.css and must stay identical to it (the parity test compares them byte for byte).

```css
@theme {
  /* Planes, darkest to lightest: deep (the water) < well (recessed) < ground (the page) < sheet < plate (lifted). */
  --color-deep: oklch(0.144 0.005 18);
  --color-well: oklch(0.155 0.007 1);
  --color-ground: oklch(0.184 0.009 4);
  --color-sheet: oklch(0.226 0.011 28);
  --color-plate: oklch(0.258 0.014 26);
  /* Hairlines: solid warm greys (hair, hair2 in the proposal) so they never shift with what is under them. */
  --color-line: oklch(0.28 0.011 27);
  --color-line-strong: oklch(0.536 0.026 57);
  /* Ink of the page: text (proposal "ink"), dim (secondary), faint (meta). */
  --color-text: oklch(0.939 0.017 68);
  --color-dim: oklch(0.764 0.029 64);
  --color-faint: oklch(0.642 0.028 60);
  /* The waterline itself (1.0): pale foam. */
  --color-foam: oklch(0.835 0.029 69);
  /* The accent role (named sodium since v2): in Two Ends it is copper, the borrower's end of the cord and the primary action. */
  --color-sodium: oklch(0.684 0.144 47);
  --color-sodium-bright: oklch(0.749 0.122 49);
  --color-sodium-deep: oklch(0.503 0.119 45);
  /* Text set on a sodium fill. */
  --color-on-sodium: oklch(0.188 0.03 49);
  /* Verdicts: data meaning only, never chrome. Garnet is the readable text cut; garnet-rule is the drawn 1.25 line. */
  --color-garnet: oklch(0.65 0.146 17);
  --color-garnet-rule: oklch(0.585 0.16 19);
  --color-emerald: oklch(0.744 0.088 157);
  --color-sapphire: oklch(0.726 0.055 254);
  /* Harbour materials (SVG only: buoys, pilings, pier, rope strands). Never text. */
  --color-buoy-red: oklch(0.514 0.131 26);
  --color-buoy-red-edge: oklch(0.338 0.086 23);
  --color-buoy-amber: oklch(0.619 0.13 47);
  --color-buoy-amber-edge: oklch(0.427 0.099 44);
  --color-buoy-green: oklch(0.541 0.061 159);
  --color-buoy-green-edge: oklch(0.382 0.042 159);
  --color-pile: oklch(0.309 0.028 36);
  --color-pile-edge: oklch(0.211 0.015 26);
  --color-pier: oklch(0.29 0.017 6);
  --color-cleat: oklch(0.688 0.028 60);
  --color-rope: oklch(0.684 0.144 47);
  --color-rope-twist: oklch(0.583 0.129 45);
  --color-rope-shade: oklch(0.427 0.099 44);
  --color-strand-home: oklch(0.697 0.086 157);
  --color-strand-home-shade: oklch(0.604 0.074 158);
  /* Two Ends (concept 3): the backer's end is cream, the borrower's end copper; the diptych ground is warm left, lamp-lit right. */
  --color-cream: oklch(0.918 0.029 78);
  --color-left: oklch(0.198 0.016 33);
  --color-right: oklch(0.195 0.005 355);
  /* The one audited exception: a QR code must be pure black on white to scan. */
  --color-qr-ink: oklch(0 0 0);
  --color-qr-paper: oklch(1 0 0);
  /* Legacy aliases (v1 names still referenced by components the engineers are migrating). Do not use in new code. */
  --color-ink: var(--color-ground);
  --color-panel: var(--color-sheet);
  --color-raised: var(--color-plate);
  --color-amber: var(--color-sodium);
  --color-amber-bright: var(--color-sodium-bright);
  --color-amber-deep: var(--color-sodium-deep);

  /* Young Serif for display (one weight), Figtree for prose and controls, one mono for numbers, addresses and hashes only. */
  --font-display: var(--font-young-serif), ui-serif, Georgia, serif;
  --font-sans: var(--font-figtree), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-spline-mono), ui-monospace, SFMono-Regular, Menlo, monospace;
  /* Legacy aliases. */
  --font-prose: var(--font-figtree), ui-sans-serif, system-ui, sans-serif;
  --font-serif: var(--font-young-serif), ui-serif, Georgia, serif;

  /* Type scale (px at 1440 in brackets), lifted from concept-1: tag 12.5, meta 14, small 15, body 17, lede 20, h3 24,
     position sentence 34, h2 40, display 60. */
  --text-tag: 0.78125rem;
  --text-tag--line-height: 1.4;
  --text-xs: 0.875rem;
  --text-xs--line-height: 1.45;
  --text-sm: 0.9375rem;
  --text-sm--line-height: 1.5;
  --text-base: 1.0625rem;
  --text-base--line-height: 1.55;
  --text-lg: 1.25rem;
  --text-lg--line-height: 1.45;
  --text-xl: 1.5rem;
  --text-xl--line-height: 1.25;
  --text-2xl: clamp(1.625rem, 1.3rem + 1vw, 2.125rem);
  --text-2xl--line-height: 1.12;
  --text-3xl: clamp(1.875rem, 1.4rem + 1.5vw, 2.5rem);
  --text-3xl--line-height: 1.08;
  --text-display: clamp(2.625rem, 1.2rem + 3.4vw, 3.75rem);
  --text-display--line-height: 1.04;
  --text-hero: clamp(2rem, 1.3rem + 2.2vw, 3rem);
  --text-hero--line-height: 1.06;
  --text-mono: 0.8125rem;
  --text-mono--line-height: 1.5;

  --tracking-display: -0.035em;
  --tracking-head: -0.03em;
  --tracking-tight: -0.02em;

  /* Radius doctrine: 4 tag/stamp, 6 control edge (r1), 12 well and inputs (r2), 20 plates and cards (r3). Pills use
     rounded-full. */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 12px;
  --radius-xl: 20px;

  --container-read: 48rem;
  --container-drive: 40rem;
  --container-page: 81rem;

  /* Motion (DESIGN-V2/motion.json). */
  --ease-ink: cubic-bezier(0.65, 0, 0.35, 1);
  --ease-settle: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-stamp: cubic-bezier(0.34, 1.4, 0.64, 1);
  --ease-bob: cubic-bezier(0.37, 0, 0.63, 1);
  --duration-tap: 120ms;
  --duration-state: 220ms;
  --duration-reveal: 600ms;
  --duration-rail: 700ms;
  --duration-haul: 2200ms;
  --duration-settle: 6000ms;

  /* Elevation doctrine: ground carries nothing; sheet = inset top highlight; plate = lift (the only cast shadow);
     well = inset dark. The primary button carries a sodium glow. */
  --shadow-sheet: inset 0 1px 0 oklch(0.96 0.03 80 / 0.05);
  --shadow-lift: inset 0 1px 0 oklch(0.96 0.03 80 / 0.06), 0 22px 48px -20px oklch(0 0 0 / 0.75), 0 2px 6px oklch(0 0 0 / 0.35);
  --shadow-plate: inset 0 1px 0 oklch(0.96 0.03 80 / 0.06), 0 22px 48px -20px oklch(0 0 0 / 0.75), 0 2px 6px oklch(0 0 0 / 0.35);
  --shadow-well: inset 0 2px 14px oklch(0 0 0 / 0.65), inset 0 -1px 0 oklch(0.96 0.03 80 / 0.03);
  --shadow-press: inset 0 1px 0 oklch(1 0 0 / 0.35), 0 14px 34px -12px oklch(0.684 0.144 47 / 0.75);
}
```

### Do's and Don'ts

- Do use a token utility for every colour, size, radius, shadow and ease. Raw hex, colour functions, arbitrary values and
  inline styles outside globals.css fail `test/design-token-discipline.test.ts`.
- Do keep one lifted plate per view (the action surface); facts go in a recessed well.
- Do let verdict colours carry data only. They never colour chrome or links.
- Don't draw axes or gridlines on the harbour: it must never read as a chart, a gauge or a slider.
- Don't draw a health history the chain does not hold. The Tape lists events; it never plots health over time.
- Don't add a second accent, glass, gradient text, a marquee or ticker band, or a flat colour band.

## Status Legend

| colour | token / state | what it means to a user |
|---|---|---|
| emerald `#7cbd96` | `good`, Rescued, the 1.5 target, home | settled: a rescue went through, the remainder went home, or the loan is at or above the target |
| garnet `#d9656f` | `bad`, TEAM, the 1.25 rescue line | refused, failed, or under the rescue line; also marks our own wallets |
| sodium `#e07a44` | `warn`, pending, near the line | needs attention or waiting |
| sapphire `#8fa9c9` | `info` | information only |
| dim `#c0afa0` | `neutral` | nothing to report |

## Craft

- **Elevation:** deep (water) < well (recessed) < ground (page) < sheet < plate. `--shadow-lift` is the only cast shadow,
  on plates. `--shadow-well` is inset. `--shadow-press` gives the primary its sodium glow.
- **Grounds (no flat bands):** page = lamp bloom top right + warm undertone left + darkening to the water + grain.
  `ground-hero` (bloom, undertone, water reflection lines every 11 px masked in from 40 percent, lamp streaks),
  `ground-harbour` (the plate holding a harbour drawing), `ground-deck` (planks every 132 px with dark joints),
  `ground-ripple` (recessed, concentric elliptical rings), `ground-ledger` (a rule every 44 px under a lamp radial),
  `ground-drive` (soft lamp from the top left), `ground-footer` (emerald hairline over the night), `tape` (perforated
  strip with a torn edge), `record-empty` (dashed, ruled, waiting for the first entry).
- **Hover:** colour and border shifts only, inside `@media (hover: hover)`. Press: `translateY(1px)`.
- **Focus-visible:** `outline: 2px solid sodium; outline-offset: 3px`, at least 3:1 on every plane (computed test).
- **Targets:** every control and link is at least 44 px tall.

## Primitives

`@utility` classes in globals.css, used through `components/ui.tsx`: `sheet`, `plate`, `well`; `btn` + `btn-primary` /
`btn-ghost` / `btn-off` (+ `btn-lg`, 52 px); `field` (+ `field-lg`, 60 px); `stamp`, `tag-team`, `chip`; `seg-track` +
`seg`; `gift-frame` (the PD-8 sentence at 18 px); `rule-single`, `rule-double`, `ledger-divider`, `leader`; `num`,
`figure`; `skeleton-line`.

## Motion

- Floats settle once on the landing (6 s, bob ease, from 14 px above), then rest. The rescue haul plays once in the money
  band (2.2 s) with Replay. Drive pages animate state changes only: the rope tautens on activation (600 ms), the
  hand-hold glows three times when lit, the cooldown arc is drawn at its true fraction (a prop, never an animation).
- Reduced motion: every animation sits inside `@media (prefers-reduced-motion: no-preference)`; base styles are the
  settled frame; the `reduce` block kills animation and transition everywhere.
