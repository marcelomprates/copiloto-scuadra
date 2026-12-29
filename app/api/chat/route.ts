import { NextResponse } from "next/server";
import { ask } from "@/lib/copilot.ts";
import { isAgentId } from "@/lib/agents.ts";
import type { Msg } from "@/lib/llm.ts";

export const runtime = "nodejs";
export const maxDuration = 60;

// Limite simples por IP (em memória) para evitar abuso da chave de API — OWASP LLM10 (consumo sem limite)
const WINDOW_MS = 60_000;
const MAX_REQ = 15;
const hitsByIp = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (hitsByIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hitsByIp.set(ip, list);
  return list.length > MAX_REQ;
}

const MAX_PERGUNTA = 1000;

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) {
    return NextResponse.json({ erro: "Muitas perguntas em pouco tempo. Aguarde um minuto." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }

  const { pergunta, historico, agente } = (body ?? {}) as { pergunta?: unknown; historico?: unknown; agente?: unknown };

  if (typeof pergunta !== "string" || !pergunta.trim()) {
    return NextResponse.json({ erro: "Escreva uma pergunta." }, { status: 400 });
  }
  if (pergunta.length > MAX_PERGUNTA) {
    return NextResponse.json({ erro: `A pergunta pode ter no máximo ${MAX_PERGUNTA} caracteres.` }, { status: 400 });
  }

  const hist: Msg[] = Array.isArray(historico)
    ? historico
        .filter((m): m is Msg => !!m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .slice(-10)
    : [];

  try {
    const result = await ask({
      pergunta: pergunta.trim(),
      historico: hist,
      agenteFixo: isAgentId(agente) ? agente : undefined,
    });
    return NextResponse.json(result);
  } catch (e) {
    console.error("[copiloto] erro:", e);
    return NextResponse.json(
      { erro: "O Copiloto não conseguiu responder agora. Tente de novo em instantes." },
      { status: 502 }
    );
  }
}
