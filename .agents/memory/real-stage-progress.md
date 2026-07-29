---
name: Real stage progress
description: Realtime analysis progress is emitted from completed orchestrator stages, not a client-side timer.
---

Streaming progress must be driven by the orchestrator's actual stage completion callback. Each update should include a concrete result from that stage; while an LLM call is pending, emit a heartbeat for the current stage rather than advancing progress.

**Why:** A simulated timer made the UI claim work was complete before it happened and obscured the source of repeated report content.

**How to apply:** Keep stage order and labels shared by server and client, use evidence/hypotheses as synthesis inputs, and make each report section perform a distinct analytical function.