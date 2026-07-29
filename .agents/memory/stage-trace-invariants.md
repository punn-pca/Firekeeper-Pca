---
name: Cognitive-stage trace invariants under conditional bypass
description: PUNN-style orchestrators with a strict "every stage in spec order" trace validator must record every stage once, even when the body is skipped because a prior LLM call already populated state.
---

When the orchestrator has a hard invariant that the trace contains all 12 stages in `COGNITIVE_DNA` order (e.g. `_validate_trace` throws `"Cognitive DNA stages must execute once and in specification order."`), you cannot conditionally skip a stage's body without recording the stage itself.

**Pattern that breaks:**

```typescript
if (state.hypotheses.length === 0) {
  this._generate_hypotheses(state);   // records HYPOTHESIS internally
}
// else: HYPOTHESIS is NEVER RECORDED → trace incomplete
```

Adding 1-2 LLM calls upstream that populate `state.hypotheses` / `state.critique` makes the bypass case frequent — which makes the invariant violation surface in production immediately.

**Two ways to fix:**

A. Add explicit `state.record(stage, output)` in the else branch — keeps the body untouched. Fastest patch when refactoring an existing pipeline.

B. Move the bypass check INSIDE the method, so the method always runs but does an idempotent early return + `state.record`. Cleaner long-term, but requires editing every method you bypass.

**`Why:`** Stage traces are not just debug breadcrumbs here — they determine validator pass/fail and feed downstream components that assume 12 distinct stages exist (memory attribution, graph construction, governance review).

**`How to apply:`** Anytime you add a pre-populating stage (LLM extraction, cache hit, manual override) upstream of a stage whose body has `state.record(...)` at its end, audit: do you skip the body? if yes, where do you record the stage? Either keep the call (with idempotent guard) or call `state.record` in the bypass branch.
