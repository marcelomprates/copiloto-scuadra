// Busca na base de conhecimento com BM25 (busca lexical).
// Para uma base pequena (dezenas de trechos) o BM25 é rápido, explicável,
// não depende de API de embeddings e roda inteiro no servidor.
import kb from "./kb-data.json" with { type: "json" };
import { KEYWORDS } from "./agents.ts";

export type Chunk = {
  id: string;
  docId: string;
  titulo: string;
  secao: string;
  agente: string;
  origem: string;
  texto: string;
};

export type Hit = Chunk & { score: number };

const STOPWORDS = new Set(
  "a o as os um uma uns umas de da do das dos em no na nos nas por para pra com sem que qual quais e ou se ao aos à às é eu voce você me meu minha seu sua ele ela isso esse essa este esta como quando onde ja já mais menos muito tem ter ser sao são foi pode posso preciso sobre entre ate até sim tambem também lo la le faco faço fazer fazemos devo dá da pra cliente".split(
    " "
  )
);

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

// Radicalização por prefixo: aproxima variações da mesma palavra
// (reclamou / reclamação -> "reclam"; procedimento / procedimentos -> "proced").
const PREFIXO = 6;
function stem(token: string): string {
  const t = token.length > 4 ? token.replace(/s$/, "") : token;
  return t.length > PREFIXO ? t.slice(0, PREFIXO) : t;
}

export function tokenize(text: string): string[] {
  return normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem);
}

const CHUNKS: Chunk[] = (kb as { chunks: Chunk[] }).chunks;
export const DOCS = (kb as { docs: { id: string; titulo: string; agente: string; origem: string; fonte: string }[] }).docs;

// Índice BM25 pré-computado
const K1 = 1.4;
const B = 0.75;
const docTokens = CHUNKS.map((c) => tokenize(`${c.titulo} ${c.secao} ${c.secao} ${c.texto}`));
const avgLen = docTokens.reduce((s, t) => s + t.length, 0) / Math.max(docTokens.length, 1);
const df = new Map<string, number>();
for (const toks of docTokens) for (const t of new Set(toks)) df.set(t, (df.get(t) ?? 0) + 1);
const tf = docTokens.map((toks) => {
  const m = new Map<string, number>();
  for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
});

function idf(term: string): number {
  const n = df.get(term) ?? 0;
  return Math.log(1 + (CHUNKS.length - n + 0.5) / (n + 0.5));
}

export function search(query: string, opts: { agente?: string; k?: number } = {}): Hit[] {
  const qTokens = [...new Set(tokenize(query))];
  const k = opts.k ?? 5;
  const hits: Hit[] = [];
  CHUNKS.forEach((chunk, i) => {
    if (opts.agente && chunk.agente !== opts.agente) return;
    const len = docTokens[i].length;
    let score = 0;
    for (const q of qTokens) {
      const f = tf[i].get(q) ?? 0;
      if (!f) continue;
      score += idf(q) * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * len) / avgLen)));
    }
    if (score > 0) hits.push({ ...chunk, score });
  });
  return hits.sort((a, b) => b.score - a.score).slice(0, k);
}

// Soma de relevância por área + reforço por palavras de intenção — usada pelo roteador como plano B (sem LLM)
const KW_BOOST = 10;
const KW_TOKENS = Object.fromEntries(
  Object.entries(KEYWORDS).map(([agente, words]) => [agente, new Set(tokenize(words))])
) as Record<string, Set<string>>;

export function scoreByAgent(query: string): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const h of search(query, { k: 8 })) totals[h.agente] = (totals[h.agente] ?? 0) + h.score;
  const q = tokenize(query);
  for (const [agente, kws] of Object.entries(KW_TOKENS)) {
    const n = q.filter((t) => kws.has(t)).length;
    if (n) totals[agente] = (totals[agente] ?? 0) + n * KW_BOOST;
  }
  return totals;
}
