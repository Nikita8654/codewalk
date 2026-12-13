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
| **Paste code (offline)** | No | Paste **Python / Java / JS / Go** + entry call → recursion tree, depth/call guards |
| **Optional LLM assist** | Yes (your key) | Richer AI narratives (optional — not required for paste) |

Offline paste transpiles your language to JS in the browser and runs it locally — great for spotting **missing / wrong base cases** and exploding call trees.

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

Works for **Python, Java, JavaScript, and Go** — no API key. Codewalk converts your paste and runs it in the browser.

1. Template dropdown → **Paste code (offline)…**
2. Set **Language** to match your code.
3. Paste a recursive function, for example Java:

```java
private boolean solve(String s, String p, int i, int j) {
  if (i < 0 && j < 0) return true;
  if (j < 0) return false;
  // ...
}
```

4. Fill **Caller arguments** (one field per parameter — e.g. `s`, `p`, `i`, `j`).
5. Click **Build tree offline** and step through the tree.

**Tips**

- Prefer small inputs so the tree stays readable.
- Stick to self-contained recursive helpers (`if` / `return` / self-calls).
- Language-only APIs (Java Streams, Python `import`, Go `fmt` / `range`, …) are blocked with a clear error — browsers don’t ship a JVM/CPython/Go runtime.

### Why not a native Java / Python / Go engine?

An accurate call tree needs **execution** (which branches run depends on your inputs). In a static website we can safely run **JavaScript** in the browser. Full native engines (JVM, CPython, Go) are huge WASM payloads or need a backend server — they break the “free static deploy, no secrets” goal.

So offline mode:
1. Reads your function in the language you picked  
2. Asks you for **each parameter**  
3. Converts a supported subset → JS and instruments calls  
4. Refuses language-specific libraries it can’t emulate (instead of inventing a wrong tree)

Optional LLM assist does **not** run native code either — it asks a model to narrate steps.

**Try breaking it on purpose**

```java
private int broken(int n) {
  return broken(n); // no base case
}
```

Entry: `broken(1)` → Codewalk flags infinite / runaway recursion.

### C. Optional LLM assist

Only if you want richer AI-written narratives:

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

1. **Public repo** — https://github.com/Nikita8654/codewalk is public.
2. **Topics + homepage** — set (`recursion`, `algorithms`, `visualization`, `education`, `nextjs`, …); homepage → https://codewalk-iota.vercel.app
3. **Star velocity** — GitHub Trending ranks sudden star growth, not total stars. A good launch day beats a quiet year.
4. **Launch posts** — Show HN, Reddit (`r/learnprogramming`, `r/algorithms`), Dev.to / Hashnode, LinkedIn/X with the demo video.
5. **Google Search Console** — add URL-prefix property `https://codewalk-iota.vercel.app/`, verify ownership, then submit sitemap `https://codewalk-iota.vercel.app/sitemap.xml` (Sitemaps → Add).
6. **Lists & newsletters** — awesome-algorithms style lists, Console.dev, TLDR, etc.

Suggested one-liner for posts:  
*“Codewalk — step through recursive call trees in the browser. Catch missing base cases offline. https://codewalk-iota.vercel.app”*

---

## License

MIT
