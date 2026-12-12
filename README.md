# Codewalk

**Recursive algorithm laboratory** — step through call trees, watch base cases fire, and catch runaway recursion.

### 🌐 Live app (public — try it now)

**https://codewalk-iota.vercel.app**

**No API key required** for curated templates or for pasting JavaScript. An optional LLM helper exists only if you want narration for other languages.

---

## Demo

Watch Subsets `[1, 2, 3]` unfold: the recursion tree grows as we take/skip each number, with voiceover explaining each beat.

[![Codewalk demo](docs/demo/brag.jpg)](https://codewalk-iota.vercel.app/demo/brag.mp4)

**[▶ Watch the demo](https://codewalk-iota.vercel.app/demo/brag.mp4)** · also at [`/demo/brag.mp4`](https://codewalk-iota.vercel.app/demo/brag.mp4) on the live site

Prefer reading? Clone and run locally (below), or open the live URL and hit **Play** on the Subsets template.

---

## What you can do

| Mode | Needs internet / API key? | What it does |
|------|---------------------------|--------------|
| **Templates** | No | Pre-built traces: subsets, fibonacci, binary search, permutations |
| **Paste code (offline)** | No | Paste JS + entry call → live recursion tree, depth/call guards |
| **Optional LLM assist** | Yes (your key) | Multi-language walkthroughs via OpenAI-compatible API |

Offline paste is the right tool when you want to see **where a recursive tree fails**: missing base cases, wrong base cases, or exploding call counts.

---

## Quick start (local)

### Requirements

- **Node.js 20+** (recommended) and npm
- A modern browser (Chrome, Firefox, Safari, Edge)

### 1. Clone

```bash
git clone https://github.com/Nikita8654/codewalk.git
cd codewalk
```

### 2. Install

```bash
npm install
```

### 3. Run the dev server

```bash
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

### 4. Production build (optional)

```bash
npm run build
npm start
```

---

## How to use the app

### A. Explore a curated template

1. Open the **Template** dropdown (top right).
2. Pick one of:
   - **Subsets / Power Set** — take/skip tree for `[1, 2, 3]`
   - **Fibonacci (naive)** — overlapping subproblems for `fib(5)`
   - **Binary Search** — recursive search in a sorted array
   - **Permutations** — backtracking tree for `[1, 2, 3]`
3. Switch **language tabs** (Python / JavaScript / Java / Go) — the walkthrough stays the same; only the source panel changes.
4. Use playback:
   - **Next / Prev** — step manually  
   - **Play / Pause** — auto-advance  
   - **Reset** — back to step 1  
   - **Speed** — playback rate  
5. Watch:
   - **Tree** — which call is current / visited / recorded  
   - **Narrative** — what this step is doing  
   - **Source** — highlighted line  
   - **State** — `cur`, call stack, results  

### B. Paste your own code (offline — recommended)

Use this to debug *your* recursion without any cloud AI.

1. Template dropdown → **Paste code (offline)…**
2. Paste a **JavaScript** recursive function, for example:

```js
function fib(n) {
  if (n <= 1) return n;
  return fib(n - 1) + fib(n - 2);
}
```

3. Set **Entry call**, e.g. `fib(5)` (or `fib(30)` to watch guards trip).
4. Click **Build tree offline**.
5. Step through the tree. If the base case is wrong or missing, Codewalk stops after a depth/call limit and shows a clear warning in the narrative.

**Tips**

- Prefer small inputs (`n ≤ 6`, short arrays) so the tree stays readable.
- Function must be declared as `function name(...)` or `const name = (...) =>`.
- Entry call must invoke that function (`name(...)`).
- Python / Java / Go cannot execute in the browser — paste a JS version for offline tracing, or use optional LLM (below).

**Try breaking it on purpose**

```js
function broken(n) {
  return broken(n); // no base case
}
```

Entry: `broken(1)` → Codewalk flags infinite / runaway recursion.

### C. Optional LLM assist

Only if you want AI-written steps for non-JS code:

1. In Paste mode, open **Optional: LLM assist**.
2. Enter API key (+ optional base URL / model). Stored in **browser `localStorage` only**.
3. Click **Generate with LLM**.

Compatible with OpenAI, OpenRouter, Azure OpenAI (adjust URL), and other `/v1/chat/completions` gateways.

---

## Project structure

```
src/
  app/                 # Next.js layout, page, styles
  components/          # Tree, playback, Monaco, paste UI
  lib/
    types.ts           # VizStep model
    templates/         # Offline curated algorithms
    offlineTrace.ts    # In-browser JS recursion tracer
    llm.ts             # Optional OpenAI-compatible client
    layoutTree.ts      # Tree layout
```

---

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS v4  
- `@xyflow/react` — recursion graph  
- `@monaco-editor/react` — source panel  

---

## Deploy on Vercel

Templates + offline JS paste need **no env vars**.

```bash
npm i -g vercel
vercel login
vercel          # preview
vercel --prod   # production
```

Or import the GitHub repo at [vercel.com/new](https://vercel.com/new).

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `npm run dev` fails | Use Node 20+; delete `node_modules` and re-run `npm install` |
| Paste says no function found | Use `function foo()` or `const foo = () =>` |
| Entry never calls a function | Match names: code has `fib`, entry must be `fib(…)` |
| Tree huge / browser slow | Lower the entry input (e.g. `fib(5)` not `fib(25)`) |
| LLM errors | Check key, base URL, and that the provider supports chat completions |

---

## Discoverability (SEO + GitHub)

**Live site SEO** (already wired in this repo): Open Graph / Twitter cards, JSON-LD `WebApplication`, `robots.txt`, `sitemap.xml`, keyword-rich meta description. Share the URL so crawlers and social previews pick up `/demo/brag.jpg`.

**GitHub “Repo of the Day / Week”** is not an official GitHub badge. Discovery usually comes from:

1. **Make the repo public** (private repos cannot trend or be starred by strangers).
2. **Star velocity** — GitHub Trending ranks sudden star growth, not total stars. A good launch day beats a quiet year.
3. **Topics + homepage** — e.g. `recursion`, `algorithms`, `visualization`, `education`, `nextjs`; homepage → https://codewalk-iota.vercel.app
4. **Launch posts** — Show HN, Reddit (`r/learnprogramming`, `r/algorithms`), Dev.to / Hashnode walkthrough, LinkedIn/X with the demo video.
5. **Lists & newsletters** — awesome-algorithms style lists, Console.dev, TLDR, etc. (pitch after you have a crisp demo + README).

Suggested one-liner for posts:  
*“Codewalk — step through recursive call trees in the browser. Catch missing base cases offline. https://codewalk-iota.vercel.app”*

---

## License

MIT
