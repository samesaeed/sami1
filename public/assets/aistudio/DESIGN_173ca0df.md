---
name: Lingua Joy
colors:
  surface: '#f9f9ff'
  surface-dim: '#cfdaf2'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eeff'
  surface-container-high: '#dee8ff'
  surface-container-highest: '#d8e3fb'
  on-surface: '#111c2d'
  on-surface-variant: '#3c4a42'
  inverse-surface: '#263143'
  inverse-on-surface: '#ecf1ff'
  outline: '#6c7a71'
  outline-variant: '#bbcabf'
  surface-tint: '#006c49'
  primary: '#006c49'
  on-primary: '#ffffff'
  primary-container: '#10b981'
  on-primary-container: '#00422b'
  inverse-primary: '#4edea3'
  secondary: '#855300'
  on-secondary: '#ffffff'
  secondary-container: '#fea619'
  on-secondary-container: '#684000'
  tertiary: '#494bd6'
  on-tertiary: '#ffffff'
  tertiary-container: '#9699ff'
  on-tertiary-container: '#1d17b2'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#6ffbbe'
  primary-fixed-dim: '#4edea3'
  on-primary-fixed: '#002113'
  on-primary-fixed-variant: '#005236'
  secondary-fixed: '#ffddb8'
  secondary-fixed-dim: '#ffb95f'
  on-secondary-fixed: '#2a1700'
  on-secondary-fixed-variant: '#653e00'
  tertiary-fixed: '#e1e0ff'
  tertiary-fixed-dim: '#c0c1ff'
  on-tertiary-fixed: '#07006c'
  on-tertiary-fixed-variant: '#2f2ebe'
  background: '#f9f9ff'
  on-background: '#111c2d'
  surface-variant: '#d8e3fb'
typography:
  headline-xl:
    fontFamily: Nunito Sans
    fontSize: 36px
    fontWeight: '800'
    lineHeight: 44px
  headline-xl-mobile:
    fontFamily: Nunito Sans
    fontSize: 28px
    fontWeight: '800'
    lineHeight: 36px
  headline-lg:
    fontFamily: Nunito Sans
    fontSize: 30px
    fontWeight: '800'
    lineHeight: 38px
  headline-lg-mobile:
    fontFamily: Nunito Sans
    fontSize: 24px
    fontWeight: '800'
    lineHeight: 32px
  headline-md:
    fontFamily: Nunito Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
  body-lg:
    fontFamily: Nunito Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  body-md:
    fontFamily: Nunito Sans
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
  body-sm:
    fontFamily: Nunito Sans
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-lg:
    fontFamily: Nunito Sans
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 20px
  label-md:
    fontFamily: Nunito Sans
    fontSize: 13px
    fontWeight: '700'
    lineHeight: 18px
  label-sm:
    fontFamily: Nunito Sans
    fontSize: 11px
    fontWeight: '800'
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
  gutter-mobile: 0.75rem
  margin: 1.5rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system expresses an encouraging, momentum-driven, and celebratory language-learning atmosphere. It treats cognitive effort as playful exploration rather than mechanical drill, creating a safe, dopamine-positive environment where mistakes feel like harmless practice and daily progress feels tangible.

The visual style blends **Gamified Tactile Micro-Interactions** with **Modern Clean Ergonomics**:
- **Tactile Affordance**: Interactive controls evoke real-world physical buttons featuring saturated base colors, subtle lower 3D edges, and responsive press-down physics.
- **Vibrant Clarity**: Surfaces remain clean, uncluttered, and light-filled, balancing hyper-saturated achievement tokens with generous whitespace to prevent cognitive overload.
- **Friendly Resilience**: Curved contours, pill-shaped badges, and soft geometry diminish performance anxiety and promote continuous engagement.

## Colors

The palette balances motivation, reward psychology, and WCAG AAA compliance for maximum legibility on mobile viewports.

- **Primary (`#10B981` Emerald)**: Core brand anchor representing progress, correctness, vocabulary mastery, and primary forward actions (e.g., "Continue", "Check Answer"). Includes a darker baseline shade (`#059669`) reserved for tactile button drop-edges.
- **Secondary (`#F59E0B` Amber Sun)**: Streak counters, XP currencies, crown achievements, and celebratory micro-banners. Paired with a deep amber base (`#D97706`) for interactive depth.
- **Tertiary (`#6366F1` Crisp Indigo)**: Focused comprehension markers, audio playback controls, grammar insights, and secondary interactive mechanics.
- **Neutral (`#1E293B` Slate)**: High-contrast typography on clean chalk surfaces (`#F8FAFC` base surface, `#FFFFFF` elevated container card surface).
- **Semantic Accents**:
  - Success: `#10B981` with light tint container `#ECFDF5`.
  - Error: `#EF4444` with error container `#FEF2F2` and 3D base `#DC2626`.

## Typography

The typography leverages **Nunito Sans** universally across all structural roles. The typeface's rounded terminals, generous x-height, and open apertures provide warm friendliness without compromising vertical rhythm or legibility during rapid reading exercises.

- **Weight Allocation**:
  - `800 (ExtraBold)`: Milestones, lesson titles, counters, and primary call-to-action button labels.
  - `700 (Bold)`: Subheadings, chip badges, flashcard prompts, and feedback alerts.
  - `600 / 500 (SemiBold / Medium)`: Sentence translations, dialogue bubbles, and instructional copy.
- **Letter Spacing**: Default `0` on standard text; `+0.02em` on `label-sm` when rendered in uppercase for gamified counters and stat pills.

## Layout & Spacing

The layout is built upon an 8pt base grid with a 4pt sub-grid specifically reserved for micro-badges, XP counters, and icon alignment.

- **Grid Architecture**: Mobile devices use a single-column 4-column sub-layout bounded by `16px` outer margins. Tablet views expand to a constrained 6-to-8-column structure capped at a maximum container width of `640px` for lessons to maintain thumb reachability.
- **Vertical Hierarchy**:
  - Screen-to-edge margins: `16px` on mobile, `24px` on tablet/desktop.
  - Exercise elements: Spaced using `space-md` (`16px`) between multi-choice options to prevent accidental taps.
  - Bottom sticky navigation / validation drawers: `space-lg` (`24px`) clearance above home indicators.

## Elevation & Depth

This design system avoids blurry, diffuse dropshadows in favor of a tactile, pseudo-3D layered construction reminiscent of classic physical game tokens:

- **The Tactile Drop Edge**: Interactive cards and buttons utilize a solid bottom stroke / offset shadow (`box-shadow: 0 4px 0 0 [Darkened_Border_Color]`) combined with a crisp `2px` border (`#E2E8F0` or matching brand shade).
- **Pressed State Physics**: When tapped or active, the element translates down by `3px` (`transform: translateY(3px)`), collapsing the 4px bottom border to `1px`. This provides instant, tangible confirmation of a tap without relying solely on screen color changes.
- **Floating Modals and Drawers**: Resting atop an overlay backdrop blur (`backdrop-filter: blur(4px)` with `#0F172A` at 40% opacity), lesson resolution trays feature an elevated edge (`box-shadow: 0 -8px 24px rgba(15, 23, 42, 0.08)`).

## Shapes

The design system uses a pill-forward and deeply rounded geometry (`roundedness: 3`):

- **Pill Elements (`9999px`)**: Primary action buttons, audio play triggers, status chips, streak pills, and progress bar tracks.
- **Containers & Question Cards (`1.25rem` / `20px` to `1.5rem` / `24px`)**: Interactive cards, translation boxes, matching tiles, and modal sheets.
- **Inner Micro-Elements (`0.5rem` / `8px` to `0.75rem` / `12px`)**: Keyboard input slots, nested tags, and visual avatars.

## Components

### Buttons
- **Primary CTA**: Emerald green fill (`#10B981`), white bold text, full-width pill shape, solid bottom border (`4px` `#059669`). On tap: translates down 3px with the bottom border reducing to 1px.
- **Secondary CTA**: White surface, 2px stroke (`#E2E8F0`), slate text (`#1E293B`), 4px bottom border (`#CBD5E1`).
- **Audio Buttons**: Circular indigo pills (`#6366F1`) with dynamic soundwave icons that scale up on press.

### Chips & Stat Badges
- **Streak & Currency Badges**: Pill-shaped auto-layout containers with `#FEF3C7` background, 1.5px `#FDE68A` border, featuring a vibrant amber flame/gem icon and `label-md` bold numeric value.
- **Grammar Tags**: Pale indigo surface (`#EEF2FF`) with `#4F46E5` label text.

### Interactive Choice Cards (Flashcards / Multi-choice)
- Standard state: `#FFFFFF` surface, 2px border `#E2E8F0`, 4px bottom shadow `#E2E8F0`, `20px` corner radius.
- Selected state: Light indigo tint surface (`#EEF2FF`), 2px stroke `#6366F1`, 4px bottom shadow `#4F46E5`.
- Correct state: `#ECFDF5` surface, 2px stroke `#10B981`, 4px bottom shadow `#059669`.
- Incorrect state: `#FEF2F2` surface, 2px stroke `#EF4444`, 4px bottom shadow `#DC2626`.

### Inputs & Text Fields
- Large-format interactive blanks with pill or rounded-xl baseline containers. Active state highlights with a bold 2px primary emerald glow and crisp cursor.

### Lesson Progress Bars
- High-contrast rounded track (`#E2E8F0`, height `16px`, pill radius).
- Fill layer: Radiant Emerald (`#10B981`) with a glossy internal highlight strip along the top edge (`rgba(255, 255, 255, 0.35)`) and animated width easing.

### Feedback Drawers (Bottom Trays)
- Correct: Smooth slide-up container in `#D1FAE5` with an emerald celebration character, `#065F46` status header, and primary Emerald "Continue" button.
- Incorrect: Slide-up container in `#FEE2E2` detailing the correct answer with `#991B1B` typography and a high-contrast recovery CTA.