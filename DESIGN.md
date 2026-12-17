---
version: 1.0
name: Yadoub-design-system
source: "UI prototype https://claude.ai/artifact/GNuuBwMJV2VCGXugcbXLTF (Version 19) + owner decisions 16 Dec 2026"
description: Arabic-first (RTL) money app for payday-to-payday users in Saudi Arabia, many Egyptian expats. White primary, orange secondary. Calm white screens, thin line icons, one big light number per screen, orange only where something needs the eye. Camel mascot walks the user toward payday. One font: Alexandria. Glass dock with four tabs and a center add button.
code: "src/design/tokens.ts (ds.* = these values 1:1; colors.* = semantic aliases used by screens), src/design/motion.ts"

colors:
  canvas: "#FFFFFF"
  ink: "#15191C"
  muted: "#5B6268"
  muted-2: "#3E4449"
  disabled: "#B9BEC3"
  line: "#ECEEF0"
  line-soft: "#F1F2F3"
  fill: "#F6F7F8"
  orange: "#F27522"          # fills, icons, bars, dots, progress. Never small text.
  orange-text: "#B4500A"     # orange text on white (5.6:1)
  orange-deep: "#8A3C08"     # text on orange-soft
  orange-icon: "#D9620F"     # stroke icons on orange-soft tiles
  orange-soft: "#FFF1EA"
  orange-soft-2: "#FFE3D4"
  orange-muted: "#F7C29C"    # past days over allowance, secondary bars
  primary-grad: "linear-gradient(135deg,#C2560C,#9A4108)"   # solid primary button only
  positive: "#0E6B45"        # income only
  positive-soft: "#E8F3EE"
  danger: "#A01F1F"          # overdue, over budget, destructive
  danger-soft: "#FDECEC"
  danger-text: "#7A1616"
  stage-dark: "#15191C"
  scrim: "rgba(21,25,28,.32)"
  glass: "rgba(255,255,255,.62)"
  wallet-mode: neutral       # neutral | brand (owner decision pending, Apple 5.2.1)
  card-rajhi: ["#3D4BFF", "#121A7A"]
  card-snb: ["#0E7C5A", "#064A36"]
  card-stc: ["#4F008C", "#1D0036"]
  card-riyad: ["#0B4EA2", "#062B5C"]
  card-alinma: ["#7A4A1E", "#3F2610"]
  card-generic: ["#30373C", "#15191C"]

typography:
  family: "Alexandria, 'IBM Plex Sans Arabic', system-ui, sans-serif"
  numeral-hero: { size: 60px, weight: 300, line: 62px, tracking: -2px, numeric: tabular }
  numeral-lg: { size: 44px, weight: 200, tracking: -1px }
  numeral-md: { size: 22px, weight: 300 }
  numeral-row: { size: 15px, weight: 300, direction: ltr }
  title: { size: 24px, weight: 500, line: 1.3 }
  title-sheet: { size: 18px, weight: 500 }
  body: { size: 15px, weight: 400, line: 24px }
  body-sm: { size: 14px, weight: 400, line: 22px }
  label: { size: 13px, weight: 400, color: muted }
  caption: { size: 12px, weight: 400 }
  micro: { size: 11px, weight: 500 }
  button: { size: 16px, weight: 500 }
  nav: { size: 11.5px, weight: 500, active-weight: 600 }

radius: { chip: 20px, input: 24px, button: 27px, row-icon: 30%, card: 22px, hero-card: 24px, sheet: 30px, dock: 9999px, phone-dialog: 32px }
spacing: { gutter: 24px, section-gap: 26px, card-pad: "14px 16px", row-height: 58px, base: 4px }
motion: { fast: 150ms, base: 250ms, sheet: "320ms cubic-bezier(.2,.8,.2,1)", count: "900ms ease-out-cubic", bar-grow: "700ms cubic-bezier(.2,.8,.2,1)", pop: "cubic-bezier(.2,1.3,.4,1)", exit-faster-than-enter: true, reduce-motion: "all animation off" }
---

> Full text (principles, layout, navigation, components, 4b spending definition, states, accessibility, logos, brand) as delivered by the "UI & UX" chat on 16 Dec 2026 (UX-SPEC 1.0 + 1.2–1.5). The prototype Version 19 is the visual reference for every screen.

## 1. Principles
1. White first. Depth from `fill` tiles and hairlines, not shadows.
2. One number per screen, thin and large. Size, never bold.
3. Orange = "look here": today's bar, add, primary button, unread answers, due-soon, 80% budget. Orange text = `orange-text`.
4. Red only for real trouble: overdue after "not yet", over salary, over budget (100%), destructive.
5. Green only for money in.
6. The camel guides (intro, gate, «اسأل يادوب»), never on money numbers.
7. Plain Arabic everywhere (app, landing, store).
8. No PRO, no locks. One plan.

## 2. Layout
390×844 reference, gutter 24, RTL, Western digits, "ر.س" after the number at ~25% size in `muted`. Section label 13px `muted` + optional `orange-text` action (≥44px). Rows with space or `line-soft` hairlines, not boxes. Rails snap and bleed to the edge.

## 3. Navigation
Glass dock floating 16px above safe area: الرئيسية | العمليات | (+) | التزاماتي | التحليل. (+) orange 56px opens a glass menu: أضف مصروفًا / سجّل بصوتك / سجّل حوالة / التزام ثابت / أضف للهدف. Glass: `glass` + blur(24px) saturate(190%) + 1px white border + soft shadow. Active: ink icon + label 600 on `fill` pill (only the active tab shows its label); inactive `muted`. «اسأل يادوب»: camel button in the home top bar. Dock hides with sheets and onboarding.

## 4b. Spending definition (one everywhere)
«الصرف» (home, analysis, budget) = outgoing − refunds, excluding own-account transfers and external transfers. BNPL per installment when debited, under «أقساط». Matched fixed obligation = spending under its own category; before payment it only reduces «باقي لك» and is not in the budget. Budget «صرفت» total = analysis «الصرف».
«باقي لك» = (salary + extra income received in period) − spending in period − (installments + fixed obligations + subscriptions due before next payday and unpaid) − goal deposits (if «اخصمه من باقي لك» on). External transfers reduce it. «دخلي غير ثابت»: period = calendar month, salary = 0, income = all received.

## 5. States
Empty: dashed block, icon tile, one sentence, optional chip. Loading: never a bare spinner >2s; wait states carry text. Error: danger-soft block with cause + next step, no blame. Offline: gray banner, capture keeps working.

## 6. Accessibility
Text ≥4.5:1 (orange text = orange-text), targets ≥44px, labels on icon buttons, role=switch, system dialogs pre-explained, state never by color alone, reduced motion off.

## 7. Logos
Initials tiles at launch (circle, line-soft fill, muted-2 letter). The logo component accepts an image source for licensed icons later. No bank logos on wallet cards.

## 8. Brand across surfaces
App, landing page, store screenshots: Alexandria, orange / orange-text, plain Arabic. Revisit colors and fonts with the owner after the first release.
