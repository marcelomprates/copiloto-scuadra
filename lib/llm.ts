// Camada fina de acesso ao modelo de linguagem.
// Provedores: "gemini" (padrão, tem camada gratuita), "anthropic" (Claude) e "mock" (sem chave, para testes).
// A chave fica só no servidor (variável de ambiente) e nunca vai para o navegador.

export type Msg = { role: "user" | "assistant"; content: string };

export type LlmRequest = {
  system: string;
  messages: Msg[];
  json?: boolean;
  maxTokens?: number;
  timeoutMs?: number;
};

// Limite de tempo por chamada: se o modelo demorar, a aplicação cai no plano B em vez de travar.
const DEFAULT_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS ?? 25000);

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
      return process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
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

// Modelo principal e reserva: se o principal estiver sobrecarregado (503), sem cota (429) ou indisponível (404),
// a mesma pergunta vai para o modelo reserva.
function geminiModels(): string[] {
  const primary = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
  const fallback = process.env.GEMINI_FALLBACK_MODEL ?? "gemini-3.6-flash";
  return fallback && fallback !== primary ? [primary, fallback] : [primary];
}

async function gemini(req: LlmRequest): Promise<string> {
  let lastError: Error | undefined;
  const models = geminiModels();
  // O tempo total é dividido entre as tentativas, para a resposta nunca passar do limite.
  const perAttempt = Math.floor((req.timeoutMs ?? DEFAULT_TIMEOUT_MS) / models.length);
  for (const model of models) {
    try {
      return await geminiWithThinking({ ...req, timeoutMs: perAttempt }, model);
    } catch (e) {
      lastError = e as Error;
      if (!/Gemini (503|429|404|500)|timeout|aborted/i.test(lastError.message)) throw lastError;
      console.error(`[copiloto] ${model} indisponível, tentando o modelo reserva:`, lastError.message.slice(0, 120));
    }
  }
  throw lastError ?? new Error("Gemini indisponível");
}

async function geminiWithThinking(req: LlmRequest, model: string): Promise<string> {
  // Nível de raciocínio baixo: respostas rápidas para perguntas simples.
  const thinkingLevel = (process.env.GEMINI_THINKING ?? "LOW").toUpperCase();
  try {
    return await geminiCall(req, model, thinkingLevel === "OFF" ? undefined : thinkingLevel);
  } catch (e) {
    // Se o modelo não aceitar o nível de raciocínio, tenta de novo sem ele.
    if (thinkingLevel !== "OFF" && /thinking/i.test((e as Error).message)) return geminiCall(req, model, undefined);
    throw e;
  }
}

async function geminiCall(req: LlmRequest, model: string, thinkingLevel?: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY não configurada");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      signal: AbortSignal.timeout(req.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature: req.json ? 0 : 0.3,
          maxOutputTokens: Math.max(req.maxTokens ?? 1024, 2048),
          ...(req.json ? { responseMimeType: "application/json" } : {}),
          ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const cand = data?.candidates?.[0];
  const text = cand?.content?.parts?.map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("") ?? "";
  if (!text) throw new Error(`Resposta vazia do Gemini (finishReason: ${cand?.finishReason ?? "?"})`);
  if (cand?.finishReason === "MAX_TOKENS") throw new Error("Resposta do Gemini cortada (MAX_TOKENS)");
  return text;
}

async function anthropic(req: LlmRequest): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY não configurada");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: AbortSignal.timeout(req.timeoutMs ?? DEFAULT_TIMEOUT_MS),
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
