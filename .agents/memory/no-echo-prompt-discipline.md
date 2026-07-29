---
name: No-echo prompt discipline for question-grounded analysis
description: When an LLM-backed orchestrator keeps paraphrasing the user's question instead of producing new insight, the fix is to (a) strip the question from system-facing prompt fields (purpose, observations, "user request" lines) and (b) replace extraction concepts in their place. The model needs to see *what the question is about*, not the question text.
---

When the pipeline's analysis output reads like "here are the considerations you mentioned" or "let me restate your ask", the underlying cause is that the LLM was given the raw question and full `[DECISION_SUMMARY]` template markers, plus a fall-through `state.purpose` that grep'd in `เกี่ยวกับ: ${request}` — every upstream stage gave the model the same surface to echo.

**Fix shape — four-layer intervention:**

1. Strip `user_input` from system-facing fields:
   - `state.purpose` should describe the analytical GOAL, not "ช่วยวิเคราะห์ ... เกี่ยวกับ: ${request}". Question-echo lives here.
   - Avoid embedding `${user_input}` directly in any LLM prompt template unless it is genuinely load-bearing. Yes-question-context is fine; verbatim-quote-context is the trap.

2. Replace the `[User request / User: ...]` line in the synthesis prompt with `Subject under analysis: <extraction.key_concepts.join(", ")>`. The model now sees what to analyze, not what to paraphrase.

3. Add an explicit ABSOLUTE RULE early in every LLM prompt:
   - "Do NOT restate, paraphrase, or echo the user's original question anywhere in your response. Output NEW insight only — facts, evidence, risks, options the user has not yet articulated."

4. Tighten upstream extraction prompts so fields don't themselves carry paraphrased question text:
   - `key_concepts` = domain terms/entities (not wording of the question)
   - `user_intent` = what help they want (fresh wording, not copy)
   - `hypotheses` = falsifiable claims about the topic (not rephrasing the question)
   - `critique_points` = specific weaknesses (not echoing the hypotheses back as critique)

**Why this works:**

LLMs trained on instruction-following honour explicit content rules more reliably than implicit ones. Saying "do not restate" once at the top gets better compliance than waving it in user-facing copy. The model also has nothing left to echo once `user_input` is removed from the prompt — the concepts list acts as the working memory of what's being analyzed.

**How to apply:**

For any LLM-backed analysis task in this codebase (or future ones), audit:
- where does the raw `user_input` appear in the prompt? Replace with `[Subject under analysis: ...]` derived from the prior extraction.
- does `state.purpose` carry request metadata? Strip it; describe the goal only.
- is there an explicit "no-restate, no-echo, output new insight" rule? If missing, add it.

Where verbatim question context IS load-bearing (verification task, code-fix task), keep the question — but only after a `this is the exact thing you must not paraphrase; your job is to act/improve/answer` framing.
