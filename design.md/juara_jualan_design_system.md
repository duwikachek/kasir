---
name: "Juara Jualan"
description: "Dark obsidian operational design system with energetic orange accents for high-speed thrift shoe sales input, OCR verification, and reporting."
---

## Overview

Juara Jualan is a mobile-first web application built for fast-paced thrift shoe sellers who process hundreds of daily transfers, verify OCR-extracted payment receipts, and share clean daily sales reports with management. The visual direction pairs deep obsidian-charcoal surfaces with sharp, energetic orange accents to convey precision, speed, and understated luxury.

The interface prioritizes scannability and thumb-friendly speed: high-contrast typography for rapid verification of nominal amounts and buyer names, clear semantic status indicators for pending or flagged receipts, and generous touch targets so an operator can log a complete sale in under 30 seconds.

## Colors

The palette is anchored in deep obsidian neutrals (`surface` at `#131315`, elevated containers stepping up through `#1B1B1D`, `#201F21`, and `#2A2A2C`) to eliminate glare during long input sessions while letting product photos and transfer receipts stand out clearly. Vibrant ember orange (`#FF6B2B`) serves as the primary action and brand accent, used deliberately for primary CTAs, active navigation states, and key metrics.

- **Primary & Accent:** `primary-container` (`#FF6B2B`) drives primary action buttons and active highlights with high-contrast dark text (`on-primary-container` `#5C1C00`). Soft peach (`primary` `#FFB59A`) handles secondary interactive text and icons on dark surfaces.
- **Surfaces & Neutrals:** Layered dark neutrals (`surface-container-lowest` `#0E0E10` through `surface-container-highest` `#353437`) establish depth without heavy borders. Neutral grays (`neutral-70` `#ADAAAD`, `neutral-80` `#C8C6C8`) support secondary metadata and timestamps.
- **Semantic Status:** `success` (`#4AE176`) marks verified funds (`Dana sudah masuk`) and ready transactions (`Siap`); `warning` (`#FFB95F`) flags receipts needing review (`Perlu dicek`) or pending shipping (`Ongkir menyusul`); `error` (`#FFB4AB`) indicates cancelled transactions or failed uploads.

```yaml
colors:
  primary: "#FFB59A"
  on-primary: "#5B1B00"
  primary-container: "#FF6B2B"
  on-primary-container: "#5C1C00"
  secondary: "#FFB59A"
  on-secondary: "#591D03"
  secondary-container: "#763216"
  on-secondary-container: "#FD9D78"
  tertiary: "#71D2FF"
  on-tertiary: "#003547"
  tertiary-container: "#00A5D7"
  on-tertiary-container: "#003648"
  error: "#FFB4AB"
  on-error: "#690005"
  error-container: "#93000A"
  on-error-container: "#FFDAD6"
  background: "#131315"
  on-background: "#E5E1E4"
  surface: "#131315"
  surface-dim: "#131315"
  surface-bright: "#39393B"
  surface-container-lowest: "#0E0E10"
  surface-container-low: "#1B1B1D"
  surface-container: "#201F21"
  surface-container-high: "#2A2A2C"
  surface-container-highest: "#353437"
  on-surface: "#E5E1E4"
  surface-variant: "#594138"
  on-surface-variant: "#E2BFB3"
  outline: "#A98A7F"
  outline-variant: "#594138"
  inverse-surface: "#E5E1E4"
  inverse-on-surface: "#303032"
  inverse-primary: "#A83900"
  shadow: "#000000"
  scrim: "#000000"
  success: "#4AE176"
  on-success: "#003915"
  success-container: "#005321"
  on-success-container: "#6BFF8F"
  warning: "#FFB95F"
  on-warning: "#472A00"
  warning-container: "#653E00"
  on-warning-container: "#FFDDB8"
  neutral-20: "#303032"
  neutral-30: "#474649"
  neutral-50: "#787679"
  neutral-70: "#ADAAAD"
  neutral-80: "#C8C6C8"
```

## Typography

Typography pairs **Red Hat Text** for crisp, geometric headings with **Instrument Sans** for clean, highly legible UI labels and body copy. **Spline Sans Mono** is reserved for currency amounts (`Rp`), reference numbers, timestamps, and pair counts with `tabular-nums` so columns and totals align cleanly.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Text"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Red Hat Text"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Red Hat Text"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The layout is mobile-first (390px target viewport) with a single-column fluid grid and comfortable 16px page margins, scaling cleanly to centered max-width containers (`480px` for focused forms, `1024px` for desktop reports). Every spacing value follows a strict 4px/8px grid so form fields, receipt previews, and summary cards align without visual clutter.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Depth is communicated through **tonal surface layering** rather than drop shadows or heavy borders. Base backgrounds sit on `surface` (`#131315`), primary cards sit on `surface-container-low` (`#1B1B1D`), and interactive or nested elements step up to `surface-container` (`#201F21`) and `surface-container-high` (`#2A2A2C`). Subtle `1px` ghost borders (`outline-variant` `#594138` or `neutral-20` `#303032`) define input fields and active cards without harsh contrast.

## Shapes

Corners are crisp and modern: medium-rounded (`12px`) for cards and input fields to feel approachable yet structured, `8px` for compact buttons and chips, and `9999px` (`full`) for status pills and avatar badges.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, immediate, and functional—supporting rapid data entry without slowing down the operator. Button presses and tab switches respond in `100ms`, while bottom sheets or verification drawers enter smoothly in `220ms`. No decorative loops or ambient animations are used; `prefers-reduced-motion` is respected.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is written in clear, direct **Indonesian** tailored to daily thrift store operations. Labels are concise and action-oriented (`Simpan Transaksi`, `Tandai Dana Masuk`, `Tutup Penjualan`, `Coba Lagi`) rather than generic (`OK`, `Submit`).

- **Tone:** Efficient, reliable, and calm under high transaction volume.
- **Capitalisation:** Sentence case for headings, labels, and buttons (`Bukti pembayaran`, `Jumlah sepatu`, `Perlu dicek`).
- **Terminology:** Use consistent PRD terms across all screens: `Bukti pembayaran`, `Foto sepatu`, `Ongkir termasuk`, `Ongkir terpisah`, `Tanpa ongkir`, `Perlu dicek`, `Siap`, `Dana sudah masuk`, `Ongkir menyusul`.
- **Numbers & Currency:** Format Indonesian Rupiah without decimals (`Rp100.000`, `Rp450.000`), pair counts with `pasang` (`4 pasang`), and display `—` when averages cannot be computed yet.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
