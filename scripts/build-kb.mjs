// Lê os documentos markdown de /kb, quebra em trechos por seção (##)
// e gera lib/kb-data.json, que é empacotado junto com a aplicação.
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const KB_DIR = join(ROOT, "kb");
const OUT = join(ROOT, "lib", "kb-data.json");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".md") ? [p] : [];
  });
}

function parseFrontmatter(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: raw.slice(m[0].length) };
}

const chunks = [];
const docs = [];

for (const file of walk(KB_DIR).sort()) {
  const { meta, body } = parseFrontmatter(readFileSync(file, "utf8"));
  const docId = relative(KB_DIR, file).replace(/\\/g, "/").replace(/\.md$/, "");
  const agente = meta.agente ?? docId.split("/")[0];
  docs.push({ id: docId, titulo: meta.titulo ?? docId, agente, origem: meta.origem ?? "", fonte: meta.fonte ?? "" });

  // Introdução (antes do primeiro ##) + uma seção por ##
  const parts = body.split(/\n(?=## )/);
  parts.forEach((part, idx) => {
    const text = part.trim();
    if (!text) return;
    const heading = text.startsWith("## ") ? text.split("\n")[0].replace(/^##\s*/, "") : "Visão geral";
    const clean = text.replace(/^#{1,2} .*\n?/, "").trim();
    if (clean.length < 40) return;
    chunks.push({
      id: `${docId}#${idx}`,
      docId,
      titulo: meta.titulo ?? docId,
      secao: heading,
      agente,
      origem: meta.origem ?? "",
      texto: clean,
    });
  });
}

writeFileSync(OUT, JSON.stringify({ geradoEm: new Date().toISOString(), docs, chunks }, null, 2));
console.log(`Base de conhecimento: ${docs.length} documentos, ${chunks.length} trechos -> lib/kb-data.json`);
