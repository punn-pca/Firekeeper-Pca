---
name: Streaming analysis UX
description: The analysis experience uses a dedicated SSE endpoint while preserving the original JSON API.
---

The analysis UI should use one assistant bubble that is created immediately, receives stage progress updates, then receives response text chunks, and finally gets enriched with the complete PCA state. Keep the original JSON analysis endpoint unchanged as a compatibility fallback.

**Why:** A single progressive message feels like the system is genuinely working and avoids duplicate error/final bubbles, while existing exports and integrations remain stable.

**How to apply:** Preserve quota enforcement and the existing orchestrator; stream status and rendered text from a companion endpoint rather than adding extra LLM calls.