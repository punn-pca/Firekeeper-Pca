---
name: PUNN questionnaire UX pattern
description: how QuestionnaireForm.tsx presents worked-example chips per field to drive structured answers
---

# PUNN questionnaire UX pattern

`src/components/QuestionnaireForm.tsx` is a two-mode form (5 initial fields + 3 supplement fields) used to compose a structured Thai prompt that fires `isDeepAnalysisMode` in `src/backend/orchestrator.ts`. To get users to write strong answers, every field has:

1. **Worked-example chips** rendered via an inline `<ExampleChips items={EXAMPLES.X} onPick={setX} />` component directly below the input. Each field has 2–3 short Thai examples that fill the input on tap. EXAMPLES constant lives near the top of the component, alongside a HINTS map of one-line rule-of-thumb explanations (e.g. "เขียนเป็น metric ที่วัดได้ หลีกเลี่ยงคำว่า 'ดี, เหมาะสม'").
2. **Reading rule for editing**: when adding chips to additional fields, anchor the edit on the field's unique `placeholder="..."` line so the replacement is unambiguous — `isDarkMode "`-style line-broken ternaries won't match if you collapse whitespace.

**Why:** the original form shipped with thin placeholders and only template-pickers for whole-form fills. The user complaint was "ขอตัวอย่างที่เข้าใจง่ายกว่า" — per-field worked examples drove answer quality without rebuilding the form layout.

**How to apply:** any time a field in this form is changed or added, mirror it in the EXAMPLES bank and re-grep `ExampleChips` to confirm 8 occurrences (5 initial + 3 supplement). The options chip's `onPick` has smart-insert logic (fills empty option slot before appending) — preserve when editing.
