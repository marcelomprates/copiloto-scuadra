import { NextResponse } from "next/server";
import { provider, modelName } from "@/lib/llm.ts";
import { DOCS } from "@/lib/retrieval.ts";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    provedor: provider(),
    modelo: modelName(),
    documentos: DOCS.map((d) => ({ id: d.id, titulo: d.titulo, agente: d.agente, origem: d.origem })),
  });
}
