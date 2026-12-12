import type { TreeEdgeDef, TreeNodeDef, VizStep } from "./types";

const STORAGE_KEY = "codewalk.llm";

export type LlmSettings = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

export const DEFAULT_LLM: LlmSettings = {
  apiKey: "",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
};

export function loadLlmSettings(): LlmSettings {
  if (typeof window === "undefined") return { ...DEFAULT_LLM };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LLM };
    return { ...DEFAULT_LLM, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_LLM };
  }
}

export function saveLlmSettings(settings: LlmSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export type PasteVizResult = {
  nodes: TreeNodeDef[];
  edges: TreeEdgeDef[];
  steps: VizStep[];
  title?: string;
};

const SYSTEM_PROMPT = `You are Codewalk, an algorithm visualization engine.
Given source code of a recursive algorithm, produce a JSON object ONLY (no markdown) with this shape:
{
  "title": "short name",
  "nodes": [{"id": "string", "label": "string"}],
  "edges": [{"id": "string", "source": "string", "target": "string", "label": "string"}],
  "steps": [{
    "id": number,
    "line": number (1-based line in the pasted code),
    "narrative": "Claude-style calm explanation of this step",
    "nodeId": "string matching a node id",
    "nodeStatus": {"nodeId": "not_reached"|"visited"|"current"|"recorded"},
    "callStack": ["fn(...)"],
    "locals": {"name": "value as string"},
    "results": ["optional recorded outputs"]
  }]
}

Rules:
- Prefer small inputs (n≤5, arrays length ≤3) so the tree stays readable.
- Every step must update nodeStatus consistently; mark the active call "current".
- Narratives should sound like a thoughtful tutor: specific, not fluffy.
- Include 15–80 steps covering enter/decide/recurse/return/record.
- ids must be unique; edges must reference existing node ids.
- Respond with raw JSON only.`;

export async function generateVizFromCode(
  code: string,
  language: string,
  settings: LlmSettings,
  signal?: AbortSignal,
): Promise<PasteVizResult> {
  if (!settings.apiKey.trim()) {
    throw new Error("Add an API key in Paste mode settings (stored in localStorage only).");
  }

  const base = settings.baseUrl.replace(/\/$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Language: ${language}\n\nCode:\n\`\`\`\n${code}\n\`\`\``,
        },
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`LLM request failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = await res.json();
  const content: string = data.choices?.[0]?.message?.content ?? "";
  const parsed = JSON.parse(stripFences(content)) as PasteVizResult;

  if (!parsed.nodes?.length || !parsed.steps?.length) {
    throw new Error("LLM response missing nodes or steps.");
  }

  // Normalize step ids and ensure nodeStatus objects exist
  parsed.steps = parsed.steps.map((s, i) => ({
    ...s,
    id: i + 1,
    nodeStatus: s.nodeStatus ?? {},
    callStack: s.callStack ?? [],
    locals: s.locals ?? {},
  }));
  parsed.edges = parsed.edges ?? [];

  return parsed;
}

function stripFences(s: string): string {
  const trimmed = s.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}
