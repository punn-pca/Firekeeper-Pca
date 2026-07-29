---
name: LLM timeout budget
description: Sequential OpenAI analysis needs different bounded timeouts for structured stages and final Thai synthesis.
---

Use a longer bounded timeout for the final synthesis call than for extraction/analysis JSON calls. The synthesis prompt is larger and Thai output can take longer; heartbeat keeps the SSE connection informative while waiting.

**Why:** A uniform 7-second ceiling caused valid OpenAI requests to fall into deterministic fallback even though the provider completed shortly afterward.

**How to apply:** Keep extraction/analysis at a bounded moderate timeout and synthesis at a longer bounded timeout; always retain abort protection and explicit fallback metadata.