---
name: SSE timeout guardrails
description: Streaming analysis must monitor the response connection and bound every upstream LLM request.
---

For POST-backed SSE, monitor `res.close`, not `req.close`, because the request body can close immediately after Express parses it. Send heartbeat events while upstream work is still running, and put bounded AbortController timeouts on every external LLM call.

**Why:** Treating the request close as a client disconnect stopped valid streams immediately, while unbounded upstream fetches made the UI appear permanently stuck when the model or network was slow.

**How to apply:** Keep progress events and heartbeat events separate from final deltas; make the client accept both, and ensure every timeout falls through to an explicit fallback or error.