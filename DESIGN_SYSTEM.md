# DESIGN_SYSTEM.md: Kinline, "Under One Lamp: the Ledger Line"

Formalized by design-forge on 2026-11-30 from the shipped code, not from intent. Binding source of every value:
`web/app/globals.css` (the `@theme` block and the `@utility` kit). This file, `brand.json`, `design/tokens.json` and
`lib/brand.ts` are mirrors, and `web/test/design-system-parity.design.test.ts` fails the web suite when any of them drifts
from the code: the `@theme` block below must equal the one in globals.css byte for byte, every OKLCH value in
`brand.json` must equal its token string exactly, and every hex anywhere (brand.json, lib/brand.ts, the favicon, the logo)
must be the exact OKLCH to sRGB conversion of its token. Deeper rationale and the signature's geometry: `design/DESIGN.md`.

## Identity

- **World statement:** a counting-house ledger left open under one lamp at night, where a named relative's pledge, a
  plain number and a chain receipt sit side by side and nothing is hidden or hyped (from DESIGN_BRIEF.md, kept verbatim in
  spirit: lamp, ledger, receipts).
- **Accent:** lamp amber, `oklch(0.8 0.135 72)` (sRGB `#f3ae51`). One hue. It is the light the page is read under, so it
  marks the one thing to press and the pledge itself. Hover lifts to amber-bright, press sinks to amber-deep; both are the
  same hue at another lightness, never a second brand colour.
- **Signature element: the Ledger Line.** A bookkeeper's single rule marks a running figure and a double rule marks a
  settled total. Kinline draws loan health as an inked amber line between a single garnet rule (the 1.25 rescue line) and
  an emerald double rule (the 1.5 target). The backer's pledge is a tag hanging over the loan; its cord goes from slack to
  taut and hauls the loan back onto the double rule, and a perforated receipt stub is stamped. Where it stays visible: the
  landing strip (one 2.2 s performance, then still, with Replay), the live instrument on /rescue/[borrower], /app/pledge
  and /skin (drawn from real chain reads only), the logo and favicon, the `ledger-divider` under every page head, and the
  footer's settled double rule.
- **Invariant phrase:** "The pledge can repay one loan, and nothing else."
- **Colour mode:** dark-only (Dami's warm-editorial-dark ruling; the product is read in the evening on phones).

## Tokens

All colour is OKLCH. Hex values are the exact sRGB conversions (for raster and non-CSS consumers only; CSS uses the
tokens).

| role | token | OKLCH (code) | sRGB |
|---|---|---|---|
| ground, deepest | `--color-well` | `oklch(0.13 0.008 65)` | `#090705` |
| ground, page | `--color-ink` | `oklch(0.16 0.009 65)` | `#100d09` |
| ground, sheet | `--color-panel` | `oklch(0.195 0.011 65)` | `#181410` |
| ground, plate | `--color-raised` | `oklch(0.235 0.013 65)` | `#221d18` |
| hairline | `--color-line` | `oklch(0.3 0.012 70)` | `#322d27` |
| control boundary | `--color-line-strong` | `oklch(0.53 0.014 70)` | `#716b63` |
| text | `--color-text` | `oklch(0.94 0.012 85)` | `#efebe2` |
| text, secondary | `--color-dim` | `oklch(0.79 0.016 80)` | `#c0baaf` |
| text, meta | `--color-faint` | `oklch(0.68 0.016 78)` | `#9e978e` |
| accent | `--color-amber` | `oklch(0.8 0.135 72)` | `#f3ae51` |
| accent hover | `--color-amber-bright` | `oklch(0.86 0.12 80)` | `#fac871` |
| accent pressed edge | `--color-amber-deep` | `oklch(0.5 0.095 62)` | `#895522` |
| verdict, settled | `--color-emerald` | `oklch(0.76 0.11 160)` | `#6dc799` |
| verdict, refused / line text | `--color-garnet` | `oklch(0.72 0.12 18)` | `#e68488` |
| verdict, drawn rule | `--color-garnet-rule` | `oklch(0.6 0.16 20)` | `#ce5057` |
| verdict, information | `--color-sapphire` | `oklch(0.76 0.085 258)` | `#90b3e7` |
| audited exception | `--color-qr-ink` / `--color-qr-paper` | `oklch(0 0 0)` / `oklch(1 0 0)` | QR only |

- **Type:** Newsreader for every word (display 600, body 400, emphasis 500 and 700), DM Mono 400 for numbers in
  instruments, hashes, addresses and code only. Major third (1.25) on a 16 px phone body; `2xl`, `3xl`, `display` and
  `hero` are fluid `clamp()` sizes. Display tracking -0.012em with balanced wrap; display numerals use the `figure` utility
  (prose face, lining and tabular, -0.02em).
- **Spacing:** Tailwind's 4 px base. Landing section rhythm 96 px phone / 128 px desktop; sheet padding 20 px / 28 px.
- **Radius scale:** sm 2 (stamps, receipt stub), md 6 (buttons, fields), lg 8 (wells), xl 12 (sheets, plates). Nothing else.
- **Containers:** read 48rem, drive 40rem, page 72rem.
- **Shadow philosophy:** soft-elevation, specifically doctrine A (see Craft).
- **Motion tokens:** eases ink, settle, stamp; durations tap 120 ms, state 220 ms, reveal 600 ms, rail 700 ms.

### Fonts (what ships)

Both families are the Google Fonts latin files (SIL OFL 1.1) cut with fontTools to what the app renders, loaded through
`next/font/local` with `display: swap` and metric-matched fallbacks (Times New Roman for Newsreader, Arial for DM Mono).
Every UI string in web/, shared/ and adapters/ is ASCII (checked), and the only weights used are 400, 500, 600 and 700.

- Newsreader: `fontTools.varLib.instancer orig.woff2 wght=400:700`, then
  `pyftsubset --unicodes=U+0020-007E,U+00A0,U+00B7,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+2212
  --layout-features=kern,liga,pnum,tnum,mark,mkmk,rvrn --flavor=woff2`: 58,152 B to 24,392 B.
- DM Mono 400: same unicode list, all layout features kept: 8,688 B to 4,900 B.
- The `@font-face` rules declare that same `unicode-range`, so any character outside it falls back per glyph to the
  serif or mono stack instead of rendering a missing glyph.

### Ready-to-paste `@theme` (dark; this is the only mode)

The block is copied from web/app/globals.css and must stay identical to it (the parity test compares them byte for byte).
There is no light block because the product has no light mode.

```css
@theme {
  /* Ground ladder (one warm role, four lightness steps): well < ink (page ground) < panel (sheet) < raised (plate). */
  --color-well: oklch(0.13 0.008 65);
  --color-ink: oklch(0.16 0.009 65);
  --color-panel: oklch(0.195 0.011 65);
  --color-raised: oklch(0.235 0.013 65);
  /* Hairlines: solid warm greys so they never shift with what is under them. */
  --color-line: oklch(0.3 0.012 70);
  --color-line-strong: oklch(0.53 0.014 70);
  /* Ink of the page: text, dim (secondary), faint (meta). */
  --color-text: oklch(0.94 0.012 85);
  --color-dim: oklch(0.79 0.016 80);
  --color-faint: oklch(0.68 0.016 78);
  /* The lamp: the single accent. */
  --color-amber: oklch(0.8 0.135 72);
  --color-amber-bright: oklch(0.86 0.12 80);
  --color-amber-deep: oklch(0.5 0.095 62);
  /* Muted jewel verdicts: data meaning only, never chrome. */
  --color-emerald: oklch(0.76 0.11 160);
  --color-garnet: oklch(0.72 0.12 18);
  /* Garnet as a drawn rule (deeper, more chroma than garnet text, which must stay readable). */
  --color-garnet-rule: oklch(0.6 0.16 20);
  --color-sapphire: oklch(0.76 0.085 258);
  /* The one audited exception: a QR code must be pure black on white to scan. */
  --color-qr-ink: oklch(0 0 0);
  --color-qr-paper: oklch(1 0 0);

  --font-prose: var(--font-newsreader), ui-serif, Georgia, serif;
  --font-sans: var(--font-newsreader), ui-serif, Georgia, serif;
  --font-serif: var(--font-newsreader), ui-serif, Georgia, serif;
  --font-mono: var(--font-dm-mono), ui-monospace, SFMono-Regular, Menlo, monospace;

  /* Type scale: major third (1.25) on a 16px phone body; display sizes are fluid. */
  --text-xs: 0.875rem;
  --text-xs--line-height: 1.45;
  --text-sm: 1rem;
  --text-sm--line-height: 1.55;
  --text-base: 1.0625rem;
  --text-base--line-height: 1.6;
  --text-lg: 1.25rem;
  --text-lg--line-height: 1.4;
  --text-xl: 1.5625rem;
  --text-xl--line-height: 1.3;
  --text-2xl: clamp(1.625rem, 1.35rem + 0.9vw, 1.953rem);
  --text-2xl--line-height: 1.2;
  --text-3xl: clamp(1.875rem, 1.45rem + 1.6vw, 2.441rem);
  --text-3xl--line-height: 1.12;
  --text-display: clamp(2rem, 1.2rem + 2.9vw, 3.4rem);
  --text-display--line-height: 1.06;
  --text-hero: clamp(1.75rem, 1.25rem + 1.9vw, 2.75rem);
  --text-hero--line-height: 1.12;
  --text-mono: 0.8125rem;
  --text-mono--line-height: 1.5;

  --radius-sm: 2px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;

  --container-read: 48rem;
  --container-drive: 40rem;
  --container-page: 72rem;

  --ease-ink: cubic-bezier(0.65, 0, 0.35, 1);
  --ease-settle: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-stamp: cubic-bezier(0.34, 1.4, 0.64, 1);
  --duration-tap: 120ms;
  --duration-state: 220ms;
  --duration-reveal: 600ms;
  /* The instrument glide: a reading moving to its new value is data motion, not a UI response, so it is slower than tap/state. */
  --duration-rail: 700ms;

  /* Elevation doctrine A: bg-step + hairline + top inset highlight. Only the lit plate gets a coloured glow. */
  --shadow-sheet: inset 0 1px 0 oklch(1 0 0 / 0.05);
  --shadow-well: inset 0 2px 10px oklch(0 0 0 / 0.45), inset 0 -1px 0 oklch(1 0 0 / 0.04);
  --shadow-plate: inset 0 1px 0 oklch(1 0 0 / 0.07), 0 40px 90px -50px oklch(0.8 0.135 72 / 0.45);
  --shadow-press: inset 0 1px 0 oklch(1 0 0 / 0.35), inset 0 -2px 0 oklch(0.5 0.095 62 / 0.6);
}
```

### Do's and Don'ts

- Do use a token utility for every colour, size, radius, shadow and ease (`bg-panel`, `text-dim`, `rounded-xl`;
  arbitrary values such as `p-[13px]` are forbidden). `test/design-token-discipline.test.ts` fails on raw hex, colour functions, arbitrary
  values or inline styles outside globals.css.
- Do step surfaces lighter as they rise: well, ink, panel, raised. Elevation is a background step plus a hairline plus a
  top inset highlight.
- Do let verdict colours carry data only (settled, refused, information). They never colour chrome, links or buttons.
- Don't add a second accent hue, a neutral drop shadow, glass, a gradient-text headline or an ad-hoc radius.
- Don't draw a health history the chain does not hold. The instrument shows today's reading only; inventing a trace is
  ruled out.
- Don't introduce a light theme without designing it; the current tokens are tuned for dark contrast (all text roles are
  at least 4.5:1 on all four grounds, computed in `test/design-contrast.test.ts`).

## Status Legend

Colour carries meaning, never decoration. Each stamp and notice takes its tone from `components/Ui.tsx` (`TONES`,
`SLIP_RULE`).

| colour | token / state | what it means to a user |
|---|---|---|
| emerald `#6dc799` | `good`, "Rescued" stamp, the 1.5 double rule | settled: a rescue went through, a transaction is done, or the loan sits on the target |
| garnet `#e68488` | `bad`, "TEAM" stamp, the 1.25 rescue line | refused, failed or under the rescue line; also marks team-run activity so it is never read as outside use |
| amber `#f3ae51` | `warn`, pending | needs attention or waiting: not deployed yet, read this first, pledge pending, gas needed |
| sapphire `#90b3e7` | `info` | information only: recompute commands, a transaction in flight |
| dim `#c0baaf` | `neutral` | nothing to report |

Known overlap: `warn` uses the accent hue. It is the one place the accent means a state, and it is always paired with a
title in words, so the colour is never the only signal.

## Craft

- **Radius scale (CF-1):** the four tokens above; `craft-lint` CF-1 finds zero ad-hoc radius literals.
- **Elevation ladder (CF-2):** well (recessed, `--shadow-well`) < ink (page) < panel (`sheet`) < raised (`plate`).
  Every surface is one step lighter than the one it sits on.
- **Shadow philosophy:** soft-elevation, doctrine A. `--shadow-sheet` is a 1 px top inset highlight at white/5;
  `--shadow-well` is an inset shade plus a bottom inset highlight; `--shadow-plate` adds the only outer shadow in the app,
  a coloured amber glow `0 40px 90px -50px` at amber/45, reserved for the lit plate; `--shadow-press` is the button's
  inset bevel.
- **Glass recipe:** none. No `backdrop-filter` anywhere (the brief rejects glassmorphism by default).
- **Hover recipe:** colour and border shifts only, never scale or lift. Links go amber to amber-bright; the primary
  button fills amber-bright; ghost buttons take an amber border and amber-bright text; fields lighten their border to
  faint; segmented choices brighten their text. Every hover rule sits inside `@media (hover: hover)` so touch screens never
  keep a stuck hover (fixed in this pass). Press: `translateY(1px)` plus an inset bevel.
- **Focus-visible recipe:** `outline: 2px solid amber; outline-offset: 3px` app-wide (fields use offset 2 px and an amber
  border). The ring is at least 3:1 on every ground (computed test).
- **Grounds:** no flat colour band. Page ground is a lamp pool plus a room vignette plus paper-fibre turbulence;
  `ground-lamp`, `ground-seal`, `ground-letter` and `ground-receipt` each compose their own light (see design/DESIGN.md s3).
- **Signature visibility:** the Ledger Line on the landing, the live instrument, the mark, the divider and the footer rule.

## Primitives

All are `@utility` classes in globals.css, used through `components/Ui.tsx`.

- **Card:** `sheet` (panel, xl radius, hairline, inset highlight), `plate` (raised, line-strong border, amber glow; the
  one lit object per page), `well` (recessed, lg radius).
- **Button:** `btn` (44 px min height, md radius, 16 px semibold) plus `btn-primary` (amber fill, well text, press bevel;
  disabled reads as an outline waiting for its condition) or `btn-ghost` (line-strong border on raised/40). Rescue and
  Pledge primaries are 48 px.
- **Input:** `field` (well inset, line-strong border, mono 16 px, focus amber, invalid garnet).
- **Badge:** `stamp` (sm radius, 1 px currentColor border, sentence case; shape means "a recorded state").
- **Rules:** `rule-single` (1.5 px garnet-rule with a soft garnet glow), `rule-double` (two 1 px emerald lines, 4 px
  apart), `ledger-divider` (three hairlines with masked ends), `leader` (dotted leader between a label and its figure).
- **Segmented choice:** `seg` (selected = raised plate, amber edge, sheet highlight). Never a primary button.
- **Loading:** `skeleton-line` (an ink sweep, killed under reduced motion).

## Motion

- **Vocabulary (semantic keyframe names):** `ink-trace`, `ghost-warns`, `line-crossed`, `cord-slack`, `cord-hauls`,
  `clasp-ties`, `pledge-drain`, `lift-trace`, `settle-lands`, `settle-trace`, `stub-stamp`, `caption-dip`,
  `caption-rescue`, `caption-settled`, `value-arrive`, `ink-skeleton`.
- **Landing set-piece:** one performance of `--ll-run: 2.2s`, iteration count 1, fill both, then it holds the settled
  frame; Replay remounts it. (design/motion.json still lists the P2 draft's 10 s loop; the CSS is binding.)
- **Defaults:** tap 120 ms ease for colour and border, state 220 ms, reveal 600 ms. Eases: ink
  `cubic-bezier(0.65, 0, 0.35, 1)`, settle `cubic-bezier(0.16, 1, 0.3, 1)`, stamp `cubic-bezier(0.34, 1.4, 0.64, 1)`.
- **Data glide:** the live instrument's nib and pledge fill move to a new reading over `--duration-rail` (700 ms, settle).
  This is deliberately slower than the 300 ms UI ceiling because it is a reading moving, not a control answering; it is
  tokenized so it is a named decision rather than a stray literal.
- **Stagger:** none on page load. The brief rejects fade-up on every block; the landing's only entrance is the signature.
- **Reduced motion (two-sided):** every set-piece and ambient animation sits inside
  `@media (prefers-reduced-motion: no-preference)`, the base styles are the settled frame, and the `reduce` block kills
  animation and transition everywhere. The set-piece stops by itself after 2.2 s (well inside WCAG 2.2.2's five seconds)
  and Replay is the user's control to see it again.
