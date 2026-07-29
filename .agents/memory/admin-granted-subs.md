---
name: Admin-granted subscription tiers
description: PUNN FIRE Framework — how tier membership / token credits work without Stripe
---

# Admin-granted subscription tiers (PUNN)

This codebase bills 3 paid tiers (199/599/999 THB/month) by monthly LLM token credits, instead of integrating a payment provider. **Why:** the user explicitly dropped Stripe twice to avoid payment-infra cost; tiers are granted by the admin through the in-app AdminPanel. **How to apply:** when adding any feature that depends on "paid plan", gate it by reading `user_store.getTierInfo(userId)` — never assume a Stripe webhook will fire.

## Economics

- free = 50k tokens/month, 0 THB
- standard = 200k tokens, 199 THB
- pro = 700k tokens, 599 THB
- ultimate = 1.5M tokens, 999 THB
- Charged per request in `server.ts /api/analyze` via `user_store.recordTokenUsage()`. Rejects with 429 when `tokens_remaining <= 0`.
- Reset is calendar-monthly (`user_store.ts nextResetIso()` -> 1st of next month UTC).

## Key files

- `src/backend/user_store.ts` — `TIERS`, `TierConfig`, `UserProfile.tier`/`tokensUsedThisMonth`/`monthlyResetAt`, methods: `ensureTierDefaults`, `getTierInfo`, `recordTokenUsage`, `promoteUser`, `listUsersForAdmin`.
- `server.ts` — `/api/me/usage` (any authed user), `/api/admin/users` + `/api/admin/promote` (admin or architect, via `isAdminRole`).
- `src/components/AdminPanel.tsx` — promote menu per row, bound to all 4 tiers.

## Don't forget

- The default architect account (`khung.kriangkrai@gmail.com` / `pca123456`) is re-promoted to **ultimate** on every boot — moved the tier-assignment OUT of the `if (!defaultUser)` block, otherwise users loaded from disk retain whatever tier they had.
