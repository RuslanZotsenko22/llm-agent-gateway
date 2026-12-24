# LLM Agent Gateway

[![CI](https://github.com/RuslanZotsenko22/llm-agent-gateway/actions/workflows/ci.yml/badge.svg)](https://github.com/RuslanZotsenko22/llm-agent-gateway/actions/workflows/ci.yml)

A NestJS API for an AI agent that calls tools and keeps answering when an LLM provider goes down. It supports Anthropic, OpenAI and any server with an OpenAI-compatible API.

This is a demo project with fictional data. It runs offline by default, so you can try it without API keys.

## Try it

```bash
npm ci
npm run build && npm start
```

```bash
curl -s localhost:3000/agent/chat \
  -H 'content-type: application/json' \
  -d '{"message": "What is (1200 - 300) * 2?"}'
```

```json
{
  "conversationId": "…",
  "answer": "[mock] Tool result: 1800",
  "providers": ["mock"],
  "steps": [
    { "tool": "calculator", "input": { "expression": "(1200 - 300) * 2" }, "output": "1800", "isError": false }
  ],
  "usage": { "inputTokens": 0, "outputTokens": 0 }
}
```

Swagger UI is at `http://localhost:3000/docs`, and `GET /health` shows the circuit state of each provider.

The `mock` provider is a set of simple rules, not a model. To use real models, copy `.env.example` to `.env`, set `LLM_PROVIDERS=anthropic,openai` with keys and model names, and start with `node --env-file=.env dist/main.js`.

With Docker:

```bash
docker build -t llm-agent-gateway .
docker run --rm -p 3000:3000 llm-agent-gateway
```

## How it works

```mermaid
flowchart LR
  Client -->|POST /agent/chat| Agent[Agent loop]
  Agent --> Router[LLM router]
  Router -->|1st| Anthropic
  Router -->|2nd, on failure| OpenAI
  Agent --> Tools[Tool registry]
  Tools --> Calculator
  Tools --> Time[Current time]
  Tools --> KB[Knowledge search]
```

1. The agent sends the conversation and the tool definitions to the router.
2. The router tries providers in order. A failing provider is skipped after 3 errors in a row and tested again after 30 seconds.
3. If the model asks for tools, the agent runs them and returns the results to the model.
4. The loop ends with an answer, or with an error after 6 steps.

## Design decisions

- **Neutral message format.** Adapters translate one internal format to each API. A turn that started on Anthropic can finish on OpenAI, with its tool results intact.
- **Tool errors go to the model.** Unknown tools, invalid arguments and exceptions come back as tool results, so the model can correct itself instead of failing the request.
- **Model output is untrusted.** Tool arguments are validated with Zod, and the calculator uses its own parser, never `eval`.
- **Whole turns in history.** Old messages are dropped by turn, so a tool call never loses its result.
- **Plain `fetch`, no vendor SDKs.** Each adapter is one small file, and tests run against a local HTTP server.

## Limits

- History is stored in memory, so it is lost on restart and not shared between instances. Redis behind `ConversationStore` would be the next step.
- Knowledge search is keyword-based (BM25), without embeddings.
- Answers are not streamed.

## Tests

```bash
npm test
```

Unit tests cover the circuit breaker, router, adapters and tools. End-to-end tests cover the HTTP API, including a provider failing in the middle of a turn. No test calls a real LLM.

## License

MIT
