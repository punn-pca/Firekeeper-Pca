---
name: Multi-stage LLM pipeline for cognitively-staged analysis
description: PUNN-style 12-stage orchestrator should not have every step call an LLM. A small number of focused sequential JSON-mode calls beats one big synthesis call when templates are rephrasing the question rather than analyzing it.
---

When the orchestrator renders intermediate stages with hardcoded regex templates (e.g. mapping a Thai question to one of philosophy/ai/verification/decision and emitting fixed prose), the system is **rephrasing the question** instead of analyzing its actual content. The downstream user-visible report is bounded by the template's expressiveness, not the model's.

**Fix shape — 3 sequential OpenAI calls per query, JSON-mode + low temperature (0.3):**

1. **Extraction** after `_observe`. Returns `{intent_category, key_concepts[], user_intent, hypotheses[], evidence_needs}`. Fills `state.understanding` (categorical) and `state.hypotheses` (substantive).
2. **Analysis** after evidence-eval. Takes the extraction as grounded context plus memory snippets. Returns `{evidence_assessment, confidence_score, critique_points[]}`. Fills `state.confidence` and `state.critique`.
3. **Synthesis** (existing `_communicate`) — unchanged. Uses the rich `state` from calls 1+2.

**Why only 3 calls, not 12:**

- Stages that don't benefit from re-derivation stay deterministic: OBSERVATION, PURPOSE (intent-driven regex OK once hypotheses are real), MEMORY (vector retrieval), MENTAL_MODEL (strategy picker), DECISION (rule-based synthesis), REFLECTION (procedural), LEARNING (write to memory).
- "Step by step, not every step" — the user explicitly accepted fewer calls when each call is grounded on the previous one's output.
- Calling LLM at every stage would 3-4× the token cost with diminishing returns.

**DOs:**

- Use `response_format: { type: "json_object" }` and a `"Reply with strict JSON only"` system message. Don't rely on ````json```` fences in the parser.
- Parser: fenced block → first `{...}` span → raw parse. All wrapped in try/catch.
- Push raw extraction/analysis JSON onto `(state as any).pcaState._extraction` / `_evidence` so the third synthesis call can reference them if needed.
- Keep token_usage accumulation across calls into `state.token_usage` (sum prompt/completion tokens).

**DONTs:**

- Don't `await` multiple LLM stages concurrently in the stage chain — sequential is what the user requested ("ตามขั้นตอน"). Concurrency belongs at caller-level batching, not the cognitive pipeline.
- Don't gut the regex fallback when LLM fails. It still produces a working report (deterministic). Notes push the failure marker.
- Don't make `_generate_hypotheses` async if extraction already filled it. Same for `_critique` after analysis filled `state.critique`. Guard with `if (state.hypotheses.length === 0)` / `if (state.critique.length === 0)`. Otherwise the stage double-records and breaks `_validate_trace` (which requires 12 stages in spec order).
