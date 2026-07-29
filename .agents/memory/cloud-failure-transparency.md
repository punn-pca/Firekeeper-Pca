---
name: Cloud failure transparency
description: Cloud LLM failures must preserve the actual source and reason through the API to the UI.
---

When OpenAI fails, expose the response source and a concise failure reason in the result metadata. Do not silently try an unconfigured local provider or make the UI infer failures from free-form notes.

**Why:** Generic fallback messaging hid whether the problem was a missing key, timeout, HTTP error, or provider outage, and made local fallback appear to be an intentional cloud result.

**How to apply:** Keep OpenAI success marked as `openai`; mark deterministic output as fallback; render the explicit reason in the assistant status panel while preserving the normal response endpoint and quota path.