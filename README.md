# Codewalk

Recursive algorithm laboratory — step through call trees with curated traces or paste your own code (LLM).

Inspired by [recursion.vercel.app](https://recursion.vercel.app/). Dark academic UI: gold for the current call, steel blue for visited nodes, forest green for recorded results.

## Features

- **Templates** with offline deterministic step traces:
  - Subsets / power set `[1, 2, 3]`
  - Fibonacci (naive) `n = 5`
  - Binary search (recursive)
  - Permutations of `[1, 2, 3]`
- **Languages:** Python, JavaScript, Java, Go (same steps; source tabs swap)
- **Playback:** Prev / Next / Play / Reset, speed slider, step counter, narrative, Monaco highlight, locals + call stack + results
- **Tree:** `@xyflow/react` recursion graph with take/skip (or pick) edge labels
- **Paste mode (LLM):** bring your own OpenAI-compatible API key (stored in `localStorage` only). Requests go from the browser to your base URL — works on free Vercel without server secrets

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run build   # production build
npm start       # serve the build
```

## Paste mode / API keys

1. Choose **Paste any code (LLM)…** in the template picker.
2. Enter:
   - **API key** — e.g. OpenAI `sk-…` (or a compatible provider)
   - **Base URL** — default `https://api.openai.com/v1`
   - **Model** — default `gpt-4o-mini`
3. Paste recursive code and click **Generate visualization**.

Keys never leave your browser except as `Authorization` headers to the base URL you set. Clear site data to remove them.

Compatible examples: OpenAI, Azure OpenAI (adjust URL/model), OpenRouter, local gateways that expose `/chat/completions`.

## Deploy on Vercel (free hobby)

No env vars required for templates or client-side LLM mode.

### Option A — CLI

```bash
npm i -g vercel
vercel login
vercel          # preview
vercel --prod   # production
```

### Option B — GitHub

1. Push this repo to GitHub.
2. Import the repo at [vercel.com/new](https://vercel.com/new).
3. Framework: Next.js (auto-detected). Deploy.

### Option C — Cursor / Vercel MCP

If the Vercel MCP is connected in Cursor, link the project and deploy from the agent. Report the real deployment URL from the tool — do not invent one.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS v4
- `@xyflow/react` — recursion tree
- `@monaco-editor/react` — source panel

## Project layout

```
src/
  app/                 # layout, page, globals
  components/          # UI (tree, playback, Monaco, paste mode)
  lib/
    types.ts           # VizStep model
    templates/         # curated algorithms + step generators
    llm.ts             # client-side OpenAI-compatible fetch
    layoutTree.ts      # tidy-tree positions
```

## License

MIT
