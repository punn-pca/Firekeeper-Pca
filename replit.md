# PUNN FIRE Framework (PCA Cognitive Architecture)

A cognitive AI reasoning system built with React + Express + TypeScript. Implements a 12-stage cognitive pipeline for structured decision analysis, inference, and evidence evaluation — with human agency preserved throughout.

## Stack

- **Frontend**: React 19, Tailwind CSS v4, Vite 8, Framer Motion
- **Backend**: Express (TypeScript), tsx dev server
- **AI Provider**: OpenAI (gpt-4o-mini) via `config.yaml`
- **Language**: Thai + English bilingual UI

## How to run

```bash
npm run dev   # starts on port 5000
```

The workflow `Start application` is configured and auto-starts.

## Configuration

Edit `config.yaml` to change the LLM provider/model:

```yaml
llm:
  provider: openai      # openai | gemini | ollama
  model: gpt-4o-mini
  temperature: 0.7
  max_tokens: 500
```

## Required secrets

| Secret | Purpose |
|---|---|
| `OPENAI_API_KEY` | OpenAI API (required for AI responses) |
| `SESSION_SECRET` | Express session signing |

## User preferences

- Uses OpenAI API (not Gemini)
