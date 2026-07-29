---
name: Mobile bottom-sheet modal pattern
description: how every modal in this app is converted to a draggable-feeling bottom sheet on <md breakpoint
---

# Mobile bottom-sheet modal pattern

Every modal in this codebase (AuthModal, PersonalHistoryModal, AdminPanel, QuestionnaireForm, plus the inline Settings modal in App.tsx) was historically a centered `max-w-*` card inside `fixed inset-0 flex items-center justify-center p-4`. On a tall narrow phone that pattern looks like a tiny island surrounded by vast empty backdrop — ugly.

The fix applied in this codebase: each modal now uses a responsive split:

**Outer wrapper** flips from `items-center` → `items-end` at <md breakpoint, drops wrapper padding to 0, gains `overflow-y-auto` so the sheet itself can scroll if it exceeds 94vh.

```tsx
<div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/60 backdrop-blur-sm md:overflow-y-auto">
```

**Inner card** flips from `rounded-2xl` → `rounded-t-2xl`, optionally `h-[85vh]` → `md:h-[85vh] max-h-[94vh] flex flex-col`, and gains `sheet-grab-card sheet-bottom-safe` classes.

The `sheet-grab-card` class (declared in `src/index.css`) adds a small 36×4px pill at the top via `::before` only on <md, mimicking iOS sheet handles. The `sheet-bottom-safe` class adds `padding-bottom: max(1rem, env(safe-area-inset-bottom))` so the iOS home indicator never sits under content.

For the chat input toolbar (App.tsx L3198), the switch from `overflow-x-auto no-scrollbar` → `flex-wrap gap-y-1.5` lets tone chips flow to a new row instead of being cropped offscreen on narrow phones.

**Why:** mobile-first design pattern from iOS / Material — users expect modals to come from the bottom edge and be dismissable by dragging. Centering max-w-md cards wastes screen real estate on tall phones.

**How to apply:** every new modal in this codebase should ship with the bottom-sheet pattern. The `sheet-grab-card` + `sheet-bottom-safe` utility combo saves all the JSX reiteration — add them to the inner card className and the mobile experience is consistent without further code.
