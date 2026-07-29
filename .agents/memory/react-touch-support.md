---
name: React touch/tablet support lift
description: re-usable pattern for desktop-first React apps to ship on touch tablets without regression
---

# React touch/tablet support lift

Turning a desktop-first React/Tailwind app into something that works on a touchscreen tablet or kiosk without breaking the desktop UX.

**Why:** the PUNN FIRE Framework shipped with `group-hover:` trash buttons invisible to touch, modals that didn't lock body scroll (so the page underneath scrolled under them), and no Escape-to-close. Tried to add hooks before the state declarations and hit a TDZ crash — easier to leave the body-scroll/Escape useEffects until *after* every modal-state hook is declared.

**How to apply:** for any React modal/dropdown added to this codebase:
1. CSS layer (index.css): add `.scroll-locked` body lock, `@media (pointer: coarse)` block with `.touch-target` (min 44×44) and `.touch-visible` (opacity 0.55 for elements that were Tailwind `opacity-0 group-hover:opacity-100`), `:focus-visible` orange ring, 16px minimum on form inputs (defeats iOS auto-zoom).
2. JS layer (App.tsx): a single useEffect that sets `body.style.overflow = "hidden"` and toggles `.scroll-locked` whenever any modal/dropdown state flips true. Combined with a keydown-`Escape` close handler in dependency order (topmost-first).
3. Component layer: any `opacity-0 group-hover:opacity-100` action button gets `touch-visible touch-target` — those classes are tuned so it sits semi-visible on touch without dominating on desktop.
4. index.html: viewport meta needs `viewport-fit=cover` so `env(safe-area-inset-*)` works for notch / chrome tablets.

**Don't forget:** when adding new useEffects that reference state, declare them *after* every state hook in the component or you'll hit "Cannot access 'X' before initialization" — TDZ applies even though the body only runs after render, because React's render path still touches the closure.
