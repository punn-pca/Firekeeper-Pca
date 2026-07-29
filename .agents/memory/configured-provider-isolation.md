---
name: Configured provider isolation
description: The selected LLM provider must be the only provider used by the cognitive pipeline.
---

The cognitive pipeline must honor the configured provider end-to-end. If OpenAI is selected, extraction, evidence analysis, and synthesis all use OpenAI; failures should be surfaced or use deterministic logic rather than silently calling another provider.

**Why:** A previous mixed pipeline called Gemini before OpenAI, which made an OpenAI-only setup look broken and produced misleading stage traces even when OpenAI credentials were valid.

**How to apply:** Route structured calls through the provider selector, keep provider names in progress and trace messages dynamic, and avoid cross-provider fallback unless the user explicitly enables it.