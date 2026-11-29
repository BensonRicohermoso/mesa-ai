# UI DESIGN DIRECTION — MODERN MONOCHROME LUXURY EDITORIAL

This document defines the permanent, project-wide UI and design standards for **MESA-AI**. Every module — including Customer Ordering, Cashier POS, Kitchen Display System (KDS), Owner Dashboard, and AI Analytics — must adhere to these guidelines to ensure a cohesive, high-fashion editorial identity.

---

## 1. Overall Design Concept

Create a sophisticated, timeless, and minimalist visual identity.

The website and all terminal interfaces should communicate:

- **Sophistication and elegance**
- **Minimalist luxury**
- **Contemporary editorial design**
- **Timeless black-and-white aesthetics**
- **Understated premium quality**

*Think of a high-end fashion publication (Vogue, Kinfolk, Aesop) merged with contemporary luxury branding.*

> **Strict Prohibitions:** Avoid generic website templates, colorful Bootstrap-style cards, playful cartoon illustrations, excessive gradients, glassmorphism, and overly rounded components.

---

## 2. Color Palette

The palette is monochrome with one brass accent. Colors come from tokens in `client/src/index.css`; never hard-code hex values in feature CSS, because the light and dark themes redefine what the tokens mean.

| Token | Light value | Purpose |
| :--- | :--- | :--- |
| `--black` | `#050505` | Ink on light pages, solid buttons, dark shells |
| `--white` | `#FFFFFF` | Cards, ink inside dark shells |
| `--off-white` | `#F7F7F5` | Page canvas |
| `--light-gray` | `#E2E2DE` | Hairline borders and dividers |
| `--muted-gray` | `#5C5C57` on light pages, `#A8A69F` inside dark shells | Secondary text, eyebrows. It switches by context so it always meets contrast |
| `--mesa-brass` | `#D4A85F` | The single accent: active rail item, eyebrows, focus on dark, brand marks. Text on brass uses `--on-brass` |
| `--success`, `--danger` (and `-on-dark` variants) | green, red | Status only: paid, errors, late orders. Never decoration |
| `--surface-1` to `--surface-3` | dark theme only | Raised panels in dark mode |

### Palette usage rules
- **Black backgrounds** for the lock screen, kitchen display, modals and other high-focus moments; **white and off-white** for reading layouts, dashboards and tables.
- **Hairline borders**: `1px solid var(--light-gray)` or `rgb(var(--white-rgb) / 0.12)` on dark.
- **Accent sparingly**: brass marks where you are, not what to read. Status uses `--success`/`--danger` plus a word, never color alone.
- **Light and dark mode**: `<html data-theme>` is `light`, `dark`, or follows the system (stored in `localStorage` as `mesa-ai.theme`). The QR tent card and the customer order QR stay black on white in both themes so they scan.

### Accessibility floor
- No text smaller than `--text-xs` (0.75rem).
- Touch targets at least `--tap-min` (44px).
- Every interactive element keeps the global `:focus-visible` ring (black on light, brass on dark).
- Numerals use lining figures (`font-variant-numeric: lining-nums`) because Cormorant Garamond defaults to old-style digits.
- Corners are square (`--radius: 0`).

### Known pitfall
Never put a `transform` animation on `.owner-content-transition` or `.owner-card`. A transformed ancestor becomes the containing block for `position: fixed`, and dialogs render off-centre.

---

## 3. Typography Hierarchy

Typography is the cornerstone of this design system. We combine three complementary font styles:

### A. Elegant Editorial Serif (`Cormorant Garamond` / `Playfair Display`)
- **Usage**: Large, dramatic, high-contrast headlines, welcome greetings, and modal titles.
- **Styling**: `font-weight: 300` or `400`, tight letter-spacing (`-0.02em` to `-0.03em`), occasional italic emphasis (`em`).
- **CSS Token**: `var(--font-serif)`

### B. Clean Modern Sans-Serif (`Montserrat` / `Inter`)
- **Usage**: Navigation, body paragraphs, form labels, buttons, tabular data, and metadata.
- **Styling for Labels & Eyebrows**: Uppercase with wide letter-spacing (`letter-spacing: 0.18em` to `0.25em`), `font-size: 0.75rem` (the minimum), `font-weight: 600`.
- **CSS Token**: `var(--font-sans)`

### C. Refined Calligraphic Script (`Pinyon Script`)
- **Usage**: Used sparingly for decorative sub-signatures and luxury accents (e.g. `MESA atelier`, `service as an art form`).
- **Styling**: Large (`1.8rem` to `2.4rem`), subdued opacity (`0.55` to `0.70`). Never use for body text.
- **CSS Token**: `var(--font-script)`

---

## 4. Layout and Composition

- **Intentional Negative Space**: Generous section padding (`clamp(2.5rem, 6vw, 6rem)`). Never crowd elements.
- **Hairline Geometry**: Thin dividers and borders (`1px solid var(--light-gray)`).
- **Asymmetrical & Split Grid**: Architectural balance with strong alignments (e.g., 60/40 cinematic splits).
- **Minimal Shadows**: Rely on sharp 1px borders and contrasting white/black surfaces. Avoid heavy fuzzy drop-shadows.

---

## 5. Component Patterns

### Buttons
- **Primary Button**: Solid `#050505` background, `#FFFFFF` text, `border: 1px solid #050505`. Hover inverts to white background with black text.
- **Secondary / Action Pill**: Transparent background, black text, `1px solid #050505`. Hover inverts to black background with white text.
- **Quiet Link Button**: Understated text with letter-spacing, hover underlines or shifts tone.
- **Typography on Buttons**: Always uppercase with wide tracking (`letter-spacing: 0.2em`).

### Form Fields & Inputs
- **Base Style**: Sharp rectangular shape, `border: 1px solid #EAEAEA`, background `#FFFFFF`.
- **Focus State**: the global `:focus-visible` ring (black on light pages, brass in dark shells).
- **Labels**: Small uppercase sans-serif with wide tracking placed above the input.

### Modal & Dialogs
- **Overlay**: Dark luxury backdrop with frosted glass blur (`rgba(5, 5, 5, 0.78); backdrop-filter: blur(8px)`).
- **Dialog Box**: Sharp `#FFFFFF` card bounded by a crisp 1px hairline border.

### PIN Keypad (POS / Station Mode)
- **PIN Indicator**: Exactly 4 circular dots (`○ ○ ○ ○`). Empty is a 1px ring; filled is solid black `#050505`.
- **Keypad Buttons**: Tactile `#FFFFFF` or `#F7F7F5` squares with serif numbers and hairline borders. Auto-submit on 4th digit.

---

## 6. Implementation Reference (CSS Tokens)

All tokens live in `client/src/index.css`: fonts (`--font-serif`, `--font-sans`, `--font-script`), colors (section 2), type scale (`--text-xs` to `--text-lg`), spacing (`--space-1` to `--space-8`), `--radius`, `--tap-min`, and motion curves. The dark theme block in the same file redefines the color tokens. Read that file for exact values rather than copying them here.

---

## 7. Golden Rule

> **The design should feel expensive through restraint, composition, photography, and typography — not through excessive decorative effects.**
