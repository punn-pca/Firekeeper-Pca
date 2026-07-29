---
name: PUNN tight mobile / iPad-Chrome spacing convention
description: how headroom was compressed to fit the welcome area + toolbar + footer on phone-sized viewports
---

# PUNN tight mobile / iPad-Chrome spacing convention

The user keeps asking to "หด" / shrink — and the user is browsing on iPad-Chrome (a narrow viewport, in a real browser, not the desktop). The default Tailwind `md:` ratios on header / footer / welcome area are too tall: the toolbar + chat input push past the viewport and the textarea / send button fall below the fold.

Convention adopted across this codebase:
- `header`: `h-10 md:h-12 lg:h-16` (40 / 48 / 64 px)
- chat feed padding: `py-0 md:py-2 lg:py-6` and `space-y-2 md:space-y-3 lg:space-y-6`
- `footer` padding: `p-1 md:p-2.5 lg:p-5`
- footer inner wrapper: `space-y-0.5 md:space-y-1 lg:space-y-2.5`
- toolbar (`flex items-center justify-between flex-wrap`) row: `py-0 md:py-0.5 lg:py-1 gap-y-0.5 mb-0`
- welcome area opener (`max-w-3xl mx-auto pt-… space-y-…`): `pt-1 md:pt-3 lg:pt-12 space-y-3 md:space-y-5 lg:space-y-8`

Critical: every shell chrome needs its own three-tier responsive step (mobile / md / lg), not just two. Tailwind's default `md:` is calibrated for ~768px iPad-width and leaves too much padding; pose tight defaults on `<sm` and add the `lg:` step only for desktop ≥1024.

**Why:** user reports bottom content cut-off on Chrome (iPad-width) at every default size. After each round of shrinking they ask again. The fix is not just "compress further" but to collapse all baseline mobile padding toward zero (`p-1`, `py-0`) and let `lg:` carry the desktop breathing room.

**How to apply:** whenever adding a new shell chrome (new top bar / new bottom panel / new modal), use three-tier responsive spacing from the start. Don't trust `md:` as the upper bound — add `lg:` for spacious desktop. Skip-mb-1 forcefully: `mb-0 md:mb-0.5`.
