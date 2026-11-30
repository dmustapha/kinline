# DESIGN.md: Kinline, "Under One Lamp: the Ledger Line"

Structured output contract (Design-Excellence P2 CAPTURE, DISTILL, BIND). Binding source of every value: `web/app/globals.css`
(`@theme` block plus `@utility` kit). Machine mirrors: `design/tokens.json`, `design/motion.json`. Teeth:
`web/test/design-token-discipline.test.ts`, `web/test/design-contrast.test.ts`. Litmus: an implementer can rebuild every
surface from this file plus the token file.

## 0. Inputs and seals
- Product truth: PRD.md, FEATURE-OBSERVABLES.md (F1 to F13), JUDGE.md, LIMITATIONS.md, DESIGN_BRIEF.md, web/ source.
- Audience: `AUDIENCE-CONTRACT.md` (contract beats taste).
- Bar: `design/CALIBRATION.md` (chit grade-setter, vouched builds axon/whopays/triage-0, EYE-ANCHOR accept and reject images).
- Selection: `SELECTION.md` (references, stock moves omitted, direction, kit adoption table).
- CAPTURE note: no live capture tonight (Dami's Chrome is off limits by instruction; the run is autonomous). The 15-site corpus
  is the reference bank; values below that came from a reference cite it. Confidence: corpus-verbatim where cited, authored
  otherwise.

## 1. Kit vs identity (dreyth THREE-PRINCIPLES LAW, G2-dreyth-frontend-standard.md)
| kit technique | decision | how / why |
|---|---|---|
| (1) values bound IN CODE: one theme source | ADOPTED | every colour, size, radius, shadow, ease lives in `@theme` in globals.css; components use token utilities only |
| token-discipline test (glitch-learning) | ADOPTED | `test/design-token-discipline.test.ts`: no raw hex / colour functions / arbitrary `x-[..]` / non-custom-property inline style in app, components, features; one audited literal (`lib/brand.ts` theme-color) asserted equal to `--color-ink` |
| computed OKLCH to WCAG contrast test | ADOPTED | `test/design-contrast.test.ts`: 8 text roles x 4 grounds >= 4.5:1, button ink on amber >= 4.5:1, focus ring >= 3:1 on every ground, input boundary >= 3:1. It caught one real defect on first run (line-strong on well 2.18:1, raised to 3:1+) |
| oklch ramps | ADOPTED | all tokens authored in OKLCH |
| per-style type bundles | ADOPTED | `--text-*` with paired `--text-*--line-height` |
| scoped dark-context remap (knot) | REJECTED | dark-only product (Dami ruling); no light bands to remap |
| twin scaffold (morrow/rectify shared theme) | REJECTED as identity, ADOPTED as structure | the kit (planes, stamps, buttons, rules) is standing structure; the identity (lamp amber, Newsreader, Ledger Line) is Kinline's own; nothing of morrow's look (red on #020202, Manrope, WebGL static, fadeInUp blur reveals) is used |
| `/judges` separate judge route | ADAPTED | Kinline already separates `/demo` (presenter and judge try), `/proof`, `/census`, `/status-truth` from the user path |
| `/skin` living style guide | ADOPTED | `/skin`: every colour role, stamps, buttons, notices, skeleton, the mark, and the Ledger Line instrument in four states; linked from /proof, not from the user nav |
| semantic keyframe names (ronin) | ADOPTED | `ink-trace`, `lift-trace`, `thread-taut`, `pledge-drain`, `stub-stamp`, `line-crossed`, `under-line-breathe` |
| mask-composite gradient hairline, grid-lines + glow kernel | REJECTED | grid-line wallpaper is on Dami's grid-reflex ban; plain hairlines carry the boundaries |
| generated brand art (webp sets, WebGL scenes) | REJECTED | no runtime assets beyond Google Fonts (contract A0); the signature is drawn in SVG/CSS |

## 2. Tokens (roles, values in `globals.css`)
Ground ladder (one warm role, L steps): well `oklch(0.13 0.008 65)` < ink `oklch(0.16 0.009 65)` (page) < panel
`oklch(0.195 0.011 65)` (sheet) < raised `oklch(0.235 0.013 65)` (plate). Hairlines: line `oklch(0.3 0.012 70)`, line-strong
`oklch(0.53 0.014 70)`. Text: text `oklch(0.94 0.012 85)`, dim `oklch(0.79 0.016 80)`, faint `oklch(0.68 0.016 78)`.
Accent (the lamp, single brand hue): amber `oklch(0.8 0.135 72)`, amber-bright `oklch(0.86 0.12 80)` (hover), amber-deep
`oklch(0.5 0.095 62)` (pressed edge). Verdicts (data only): emerald `oklch(0.76 0.11 160)` worked/settled, garnet
`oklch(0.72 0.12 18)` refused/TEAM/the rescue line, sapphire `oklch(0.76 0.085 258)` information. Audited exception:
qr-ink black, qr-paper white. Base roles = 6 (ground, line, text, accent, verdict family, qr exception) per CORE-COLOR-1.
Alpha ladder: accent at /5 (gift slip fill), /10 (rail band), /35 (selection), /50 (gift slip border), glows /6 to /16.

Type: Newsreader (optical sizes 6 to 72, one prose family for every word) + DM Mono (numbers in instruments, hashes,
addresses, code only). Scale major third on 16px: xs 14, sm 16, base 17, lg 20, xl 25, 2xl clamp(26, 21.6+0.9vw, 31.25),
3xl clamp(30, 23.2+1.6vw, 39), display clamp(32, 19.2+2.9vw, 54.4); mono 13. Display tracking -0.012em, balanced
wrap. Display numerals (`figure` utility): prose face, lining + tabular, -0.02em.
Spacing: 4px base (Tailwind spacing scale); section rhythm landing 96px phone / 128px desktop (`space-y-24 sm:space-y-32`).
Radii: sm 2 (stamps, stub), md 6 (buttons, fields), lg 8 (wells), xl 12 (sheets, plates).
Containers: read 48rem (judge pages, landing bands), drive 40rem (borrow, pledge, rescue), page 72rem (frame).
Elevation doctrine A (bg-step + hairline + inset highlight): sheet `inset 0 1px 0 white/5`; well `inset 0 2px 10px
black/45, inset 0 -1px 0 white/4`; plate = sheet + coloured amber glow `0 40px 90px -50px amber/45` (the lit object only);
buttons `--shadow-press`. Zero neutral in-flow drop shadows; no overlays exist.

## 3. Grounds (no flat band; each composed for its argument)
- Page: lamp pool `radial 70rem x 34rem at 50% 6rem amber/11` + inner pool `40 x 22rem amber-bright/6` + room vignette
  `radial 150% x 110% at 50% 0, transparent 52% -> near-black/85` + `ink -> well` vertical, plus paper-fibre turbulence
  (`baseFrequency .012 .55`, 3 octaves, soft-light 9%). Scrolls with the page so the lamp hangs over the head of the page.
- Hero band (`ground-lamp`, full bleed): a second pool centred on the rescue point (`48% x 70% at 54% 52%`), so the glow sits
  behind the object it lights; the signature's two rules run edge to edge through it (figure fused with field).
- Count sheet (`ground-seal`): recessed well with a blind-embossed census seal (two raised rings lit top-left, shadowed
  bottom-right, amber bloom) under the recorded state stamps.
- Letter band (`ground-letter`): a torn-off slip, perforated top edge (`mask radial circle 5px at 9px 0, 18px pitch`), lit
  from its top-left corner.
- Footer (`ground-receipt`): well dark with the settled double rule across its head.

## 4. The signature: the Ledger Line (verbatim geometry)
Meaning: single garnet rule = the 1.25 rescue line (a running figure); emerald double rule = 1.5 target (settled total); amber
trace = loan health; amber reserve block = the backer's pledge; vertical amber thread = the kin bond; nib = the press;
emerald stub = the receipt. State encoding: no pledge (no block, no thread), active (thread solid), under line (taut thread,
garnet cross mark), rescued (stub, trace on the double rule), drained pledge (block at 70%), unreadable (rail without nib and a
plain sentence), healthy/above (nib emerald, no lift).
Landing strip, `viewBox="0 0 1200 260"`, `preserveAspectRatio="xMidYMid slice"` (phones crop around the rescue), clipped
to its frame. The rescue is a SLING (round-2 critic: a vertical jump read as a step chart):
- y(hf) = 300 - (hf - 1.0) x 350 (1.25 -> 212.5, 1.5 -> 125).
- Trace before: `M0 83 C60 86 100 92 120 97 S200 112 240 118 S320 138 360 146 S440 166 480 174.5 S540 190 560 195 S590 208 600 212.5 S628 224 646 228`
- Lift (the loan rising out of the sling): `M646 228 C662 229 670 196 684 166 S708 128 736 125`
- Trace after: `M736 125 C780 127 820 128 860 126 S960 121 1040 124 S1140 120 1200 118`
- Ghost "without a pledge, it sinks" (garnet, dash 3 6, 55%): `M646 228 C690 236 740 248 800 262`, label at 560,254.
- Reserve: rect x624 y6 w56 h96 rx3 (amber/12 fill, amber stroke) + fill rect, scaleY 0.7 from top when drained; label
  "the backer's pledge" end-anchored at 612,30.
- Cord: line 652,102 -> 646,228, amber-bright 2.25, taut at rest (scaleY 1). Clasp: ring r10 + dot r4 at 646,228.
- Cross mark: circle 600,212.5 r5 garnet at 50%. Settle mark: emerald circle r5.5 at 736,125.
- Stub: rect x492 y134 w128 h32 rx2 emerald stroke, text "repaid 0.0456" at 503,155 DM Mono 14, rotate(-3deg).
- Rules (HTML, full bleed 100vw): double rule top 47.3077% (123/260), 4px tall, 1px emerald top and bottom; single rule top
  81.7308% (212.5/260), 1px garnet. Labels (body size, verdict colour) sit just under each rule's left end.
- Frame: 15rem tall below 40rem; `aspect-ratio: 1200/260` above. One performance (2.2s), then hold; Replay remounts.
- Caption: three steps (dip, press, settled) lit in sync, Replay, and the honesty line with the real rescue tx.
Round-3 object amendments (binding, supersede the rect/dot/line above):
- Pledge TAG: `M640 12 H664 L680 28 V100 Q680 104 676 104 H628 Q624 104 624 100 V28 Z` (amber/12 fill, amber 1.5 stroke),
  eye circle 652,24 r4.5 (ink fill, amber stroke); fill = rect 620,10 64x96 clipped to the tag (`#ll-tag-clip`),
  scaleY(0.7) from the BOTTOM when drained.
- Cord: slack bow `M652 104 C708 150 596 192 646 228` (amber, dash 3 5) visible 30-40% then gone; taut line 652,104 ->
  646,228 appears at 44% with scaleY 1.03 overshoot (stamp ease), taut at rest.
- Shackle (the clasp): `M634 214 V228 A12 12 0 0 0 658 228 V214` stroke amber-bright 3 round + pin `M630 214 H662` 3.5.
- Ghost extended: `M646 228 C690 236 740 248 800 262 S880 300 920 330` (sinks off the frame), garnet-rule, dash 3 6, 75%.
- Stub: rect 488,134 134x32, perforation `M499 137 V163` (emerald dash 2 3), text at 507,155.
- Rule labels at the RIGHT end of each rule, under it, body size, verdict colour.
- New token `--color-garnet-rule: oklch(0.6 0.16 20)` for drawn rules and ghosts (garnet text keeps oklch(0.72 0.12 18) for
  contrast); `.rule-single` = 1.5px garnet-rule + `0 0 14px 0.5px garnet-rule/55` glow.
Live instrument amendments: tag path `M484 12 H500 L514 26 V80 Q514 84 510 84 H474 Q470 84 470 80 V26 Z` (fill scaled
from the bottom by pledge/debt), eye 492,23 r3.5; labels end-anchored at x636 (target above its rule, line below its rule);
receipt stub hidden below md and shown as HTML "Last rescue: repaid X"; no-loan without a receipt draws no plot.
Landing amendments: three people as full-width ledger ROWS (who 3 / can 5 / "The limit." garnet + text 4, right-aligned)
standing on a `.rule-single` with the caption "1.25: the only line a rescue answers to"; census = lamp-lit band, heading
column 5 + count sheet 7 (stack below lg), sheet ends in an open line bordered emerald/40: "First outside user ... not yet,
written here when it happens". The circular seal object was removed (round-3 critic: read as a dial).

Live instrument (`HealthGauge`, rescue plate, pledge plate, /skin), `viewBox 0 0 640 220`, y(hf) = 200 - (hf - 0.9) / 1.2 x 180
(clamped 0.9 to 2.1): amber/5 band between the rules; garnet single rule at y(trigger); emerald double rule at y(target) +/- 2;
today's reading as a 2.75 amber stroke from x40 to the nib at x430 (garnet under 1.0); nib r7 (garnet under the line, amber
in the band, emerald settled) with a hairline ring r13, gliding via `transform: translateY(var(--ny))` 700ms settle.
With a pledge: reserve rect x470 y12 w44 h72 filled bottom-up to min(1, pledge/debt), cord 492,84 -> nib (solid when active,
dashed 4 5 when pending), dashed lift from the nib to the target with a hollow ghost nib when `previewRescue.allowed`.
Without a pledge: dashed empty reserve "no pledge yet", and under the line the garnet ghost curve
`M nib C +60 +8, +120 +22, +190 +44` with "without a pledge, it sinks". Receipt stub (rect x514 w120 h26) when the
address has a rescue. No loan: the two rules at rest (viewBox 0 70 640 150) plus the last receipt if any.
Phones: SVG labels hide below 48rem and the legend list under the meter takes over (F-21). Reading: `figure text-5xl` value
then the position sentence (F-7 wording unchanged); the gauge note sits behind "How this number is read".
Mark (`LedgerMark`, header and `app/icon.svg`): 32-unit box, trace `M5 13 C9 15 12 19 15 21 L15 10 C19 10 24 10 29 9`, double
rule `M5 12.5 H29 M5 7.5 H29` emerald, single rule `M5 19 H29` garnet.
Elsewhere: `ledger-divider` (hairline, hairline, hairline at 0/4/7px, masked ends) under every page head and sheet title;
"Rescued" emerald stamp on every rescue ledger row (rescue page, census); loading = `skeleton-line` ink sweep.

## 5. Components (B4 entries)
- Header: border-b hairline, mark + wordmark (Newsreader 600, xl), nav in two groups split by a 1px divider: user tasks
  (dim) and proof pages (faint); each link min-h-11, active = amber double-rule underline (`h-1 border-y`), hover shows it at
  50%. Connect wallet = ghost button. Phones: nav wraps to its own row under the mark.
- TEAM banner (`role=note`, first on every route): well, garnet "TEAM" stamp + banner sentence (verbatim TEAM_BANNER).
- Page head: h1 3xl medium, lede base dim max 65ch, ledger divider.
- Sheet / plate / well: section 3 values; padding 20px phone, 28px desktop.
- Sheet title: h2 xl medium + optional faint aside + divider.
- Buttons: `btn` 44px min, radius 6, 16px semibold; primary amber fill, well-colour text, press shadow, hover amber-bright,
  active translateY(1px) + inset; ghost line-strong border on raised/40, hover amber border and text; disabled opacity .42 +
  not-allowed. Rescue and Pledge primary buttons are 48px, 17px.
- Field: well inset, line-strong border, mono 16px, hover faint border, focus amber, invalid garnet.
- Stamp (Pill): radius 2, 1px currentColor border, 14px medium, tone = text colour.
- Notice (slip): well + 2px left rule in tone colour; title in tone colour; role alert for bad, status otherwise.
- Stat (ledger line): label (base) + dotted leader + figure (mono lg tabular), hint faint xs. Replaces the stat-tile grid.
- Three hands (landing): one sheet, ordered list, 12-col rows: number (mono amber) + who / what they do / "The limit".
- Gift slip (pledge): label with amber/50 border, amber/5 fill, 20px checkbox, base text; Pledge stays disabled until checked.
- Borrow advice: amber left rule, xl sentence, cap in amber-bright mono, danger price in garnet mono; steps are wells with a
  left rule coloured by step state (emerald done, amber active, garnet rejected or refused or failed).
- Census tiers: divided rows, tier title + count stamp, "None yet. Zero stays zero." kept verbatim.
- Proof: divided transaction rows with mono block numbers right-aligned; claims as a ledger table (line-strong header rule).
- Status-truth: the two answers in wells side by side; "failed quietly" in garnet; MCP_PRESENTATION_ONLY stamp.
- Demo: one sheet, eight divided step rows (number, title, "Say:" line, the real link); mode toggle in a well segmented group.
- Footer receipt: "What this is not" (verbatim) + Proof and Run the keeper links (44px).

## 6. Motion (see motion.json)
Eases: ink `cubic-bezier(.65,0,.35,1)`, settle `cubic-bezier(.16,1,.3,1)`, stamp `cubic-bezier(.34,1.4,.64,1)`.
Durations: tap 120ms, state 220ms, reveal 600ms, rail 700ms. Landing set-piece: 10s cycle, rescue complete by 2.0s (20%), then
holds; Pause control. Product pages: no ambient motion; rail glides on a new reading; the under-line nib breathes.
Reduced motion (two-sided): all set-piece animation lives inside `@media (prefers-reduced-motion: no-preference)`; the base
styles ARE the settled end state, and the `reduce` block kills all animation and transition.

## 7. Parity binding (PARITY-TARGETS hard targets; evidence in ai/design-qa-report.md)
| target | how Kinline meets it | proof |
|---|---|---|
| CORE-COLOR-1 <= 6 base roles | ground, line, text, accent, verdict family, qr exception | globals.css @theme |
| CORE-COLOR-2 one accent | amber only; verdicts never chrome | token-discipline test + grep |
| CORE-ELEV-1 no neutral in-flow drop shadow | doctrine A, glow only on the plate | globals.css shadows |
| CORE-TYPE-1 scale + clamp display | major third, clamp on 2xl/3xl/display | globals.css |
| CORE-MOTION-1 reduced-motion block (two-sided) | no-preference gate + reduce kill | globals.css |
| CORE-STATE-1 full state layer, ring >= 2px, >= 3:1 | btn/field/link/summary/checkbox states; 2px amber ring, contrast test | design-contrast.test.ts |
| signature present and state-encoding | Ledger Line on landing, rescue, /skin, mark, dividers | screenshots design-results/ |
