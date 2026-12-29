// Camada fina de acesso ao modelo de linguagem.
// Provedores: "gemini" (padrão, tem camada gratuita), "anthropic" (Claude) e "mock" (sem chave, para testes).
// A chave fica só no servidor (variável de ambiente) e nunca vai para o navegador.

export type Msg = { role: "user" | "assistant"; content: string };

export type LlmRequest = {
  system: string;
  messages: Msg[];
  json?: boolean;
  maxTokens?: number;
};

export function provider(): "gemini" | "anthropic" | "mock" {
  const p = (process.env.LLM_PROVIDER ?? "").toLowerCase();
  if (p === "anthropic" || p === "mock" || p === "gemini") return p;
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "mock";
}

export function modelName(): string {
  switch (provider()) {
    case "gemini":
      return process.env.GEMINI_MODEL ?? "gemini-3.8-flash";
    case "anthropic":
      return process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5";
    default:
      return "mock (sem LLM)";
  }
}

export async function complete(req: LlmRequest): Promise<string> {
  const p = provider();
  if (p === "gemini") return gemini(req);
  if (p === "anthropic") return anthropic(req);
  throw new Error("MOCK_MODE");
}

async function gemini(req: LlmRequest): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY não configurada");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelName()}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature: req.json ? 0 : 0.3,
          maxOutputTokens: req.maxTokens ?? 1024,
          ...(req.json ? { responseMimeType: "application/json" } : {}),
        },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  if (!text) throw new Error("Resposta vazia do Gemini");
  return text;
}

async function anthropic(req: LlmRequest): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY não configurada");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: modelName(),
      max_tokens: req.maxTokens ?? 1024,
      temperature: req.json ? 0 : 0.3,
      system: req.system,
      messages: req.messages,
    }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return (data?.content ?? []).map((b: { text?: string }) => b.text ?? "").join("");
}
