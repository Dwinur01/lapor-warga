---
name: LaporWarga Civic Modern
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#434655'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#747686'
  outline-variant: '#c4c5d7'
  surface-tint: '#2151da'
  primary: '#0037b0'
  on-primary: '#ffffff'
  primary-container: '#1d4ed8'
  on-primary-container: '#cad3ff'
  inverse-primary: '#b7c4ff'
  secondary: '#4b41e1'
  on-secondary: '#ffffff'
  secondary-container: '#645efb'
  on-secondary-container: '#fffbff'
  tertiary: '#00496b'
  on-tertiary: '#ffffff'
  tertiary-container: '#00628d'
  on-tertiary-container: '#abdaff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dce1ff'
  primary-fixed-dim: '#b7c4ff'
  on-primary-fixed: '#001551'
  on-primary-fixed-variant: '#0039b5'
  secondary-fixed: '#e2dfff'
  secondary-fixed-dim: '#c3c0ff'
  on-secondary-fixed: '#0f0069'
  on-secondary-fixed-variant: '#3323cc'
  tertiary-fixed: '#c9e6ff'
  tertiary-fixed-dim: '#89ceff'
  on-tertiary-fixed: '#001e2f'
  on-tertiary-fixed-variant: '#004c6e'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 14px
rounded:
  sm: 0.5rem
  DEFAULT: 1rem
  md: 1.5rem
  lg: 2rem
  xl: 3rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1.25rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-log: 1.25rem
  space-lg: 1.5rem
  space-xl: 2rem
  space-2xl: 3rem
---

## Brand & Style

This design system establishes a trusted yet friendly aesthetic tailored for an Indonesian public reporting application. The brand personality balances civic authority with approachable warmth, fostering civic engagement and community trust. 

The visual style merges Corporate Modern reliability with soft, human-centric touches, avoiding sterile bureaucracy in favor of an inviting, optimistic tone that encourages citizens to participate in community betterment.

## Colors

The color palette is anchored by a deep primary blue representing civic trust and reliability, paired with an indigo AI accent that highlights smart triage and automated categorization features. 

Neutral slates provide high-contrast readability for dense municipal data, while vibrant semantic tones clearly communicate report statuses (success, warning, danger, info) across diverse lighting conditions and screen qualities.

## Typography

Typography relies entirely on Plus Jakarta Sans to maintain a soft, approachable, yet highly legible structure across all municipal reporting interfaces. 

Type scales are optimized for rapid scanning on mobile devices, ensuring critical incident details, timestamps, and location data remain unmistakable in high-stress outdoor environments.

## Layout & Spacing

A 12-column fluid grid system governs the layout, supported by a strict 4px spacing rhythm. This ensures consistent alignment and proportional whitespace across mobile form factors, tablets, and desktop dashboards used by municipal operators.

Outer margins adapt responsively from compact mobile gutters to spacious desktop viewports, maintaining a comfortable touch target environment and reducing cognitive overload during incident submission.

## Elevation & Depth

Elevation is conveyed primarily through tonal surface layering combined with soft, ambient shadows tinted with primary blue undertones. This creates a friendly, tactile hierarchy without harsh industrial borders. 

Interactive elements like floating action buttons and bottom sheets utilize gentle, diffused drop shadows to signal elevation changes clearly against neutral backgrounds.

## Shapes

The shape language utilizes generous rounding (12px to 24px) to soften the formal nature of municipal reporting. 

Containers, cards, inputs, and primary buttons feature smooth curves that invite touch interaction and project an approachable, community-first personality.

## Components

### Buttons
Buttons feature generous 12px to 16px corner radii with solid primary blue fills for main actions, indigo accents for AI-assisted features, and subtle slate outlines for secondary actions. Touch targets must maintain a minimum height of 44px.

### Chips
Status chips and categorical filters use soft pastel backgrounds derived from semantic color tokens, paired with matching dark text to indicate report states (e.g., *Menunggu*, *Diproses*, *Selesai*).

### Lists
Report lists utilize card-based row architectures with clear visual separation, displaying thumbnail previews, metadata tags, and status indicators in a scannable vertical rhythm.

### Checkboxes & Radio Buttons
Controls incorporate smooth 4px rounded squares for checkboxes and fully circular radio indicators, utilizing primary blue accents when selected.

### Input Fields
Form inputs feature light neutral backgrounds, rounded corners (12px), clear floating labels, and dedicated error/helper text slots below the container to guide users through incident submissions.

### Cards
Report summary cards feature elevated surfaces with generous padding, soft shadows, and prominent thumbnail containers optimized for photo-heavy civic submissions.

### Additional Components
- **AI Triage Banner:** Highlights automated categorization and urgency scoring using the indigo accent gradient.
- **Location Map Preview:** Embedded map cards with rounded corners for pinpointing incident coordinates.
- **Timeline Tracker:** Vertical step indicators showing the real-time progress of a submitted report through municipal departments.