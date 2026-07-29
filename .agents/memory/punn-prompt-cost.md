---
name: PUNN normal-mode prompt trim
description: token-cost reduction in src/backend/orchestrator.ts normal-mode branch
---

# PUNN orchestrator normal-mode prompt trim

The PUNN `_communicationPrompt` normal-mode branch shipped with ~750 tokens of meta-rules (10 numbered rule blocks repeating "don't be definitive", "use hedging", "objective voice", "no formula response", "always cite standards", "preserve human agency", "DECISION_SUMMARY line"). We replaced the whole block with one compact rules line plus a minimal data footer.

**Why:** rule text was already implicit — the model knows hedging, objectivity, anti-fluff — and rephrasing them each request was wasting ~$0.0003 per call across thousands of calls/month. After trim, the prompt is ~120 tokens plus user/context data; estimated ~40-50% drop in prompt tokens for normal (non-deep-analysis) calls.

**How to apply:** any time the orchestrator or system prompt gets a "what should the persona sound like" edit, prefer collapsing verbose multi-numbered rule blocks into a single dense rule string. Re-expand only if tests show regressions in voice/quality.

## Other cost controls already in place

- `max_tokens` capped at 600 in orchestrator (settings-driven).
- `gpt-4o-mini` default model in `config.yaml` (cheaper than `gpt-4o`). `gpt-4.1-nano` is the cheapest but not yet verified on the user's OpenAI tenant.
- `CRITICAL_DYNAMIC_REASONING_SUMMARY` rule kept exactly one closing Thai `[DECISION_SUMMARY]:` line (≤25 words). Don't let this drop — it's used downstream for evaluation.
