import { test } from "node:test";
import assert from "node:assert/strict";
import { search, scoreByAgent } from "../lib/retrieval.ts";

function topAgent(q: string) {
  return Object.entries(scoreByAgent(q)).sort((a, b) => b[1] - a[1])[0]?.[0];
}

test("encontra o sistema Selada para pratos líquidos", () => {
  const hits = search("embalagem para sopa e caldo líquido", { k: 3 });
  assert.ok(hits.length > 0);
  assert.match(hits.map((h) => h.texto).join(" "), /Selada/);
});

test("encontra o pedido mínimo do canal personalizado", () => {
  const hits = search("pedido mínimo personalizado com logo", { agente: "comercial", k: 3 });
  assert.match(hits.map((h) => h.texto).join(" "), /2\.000/);
});

test("roteamento lexical por área", () => {
  assert.equal(topAgent("cliente reclamou de vazamento, qual o procedimento?"), "operacoes");
  assert.equal(topAgent("Cliente reclamou de vazamento. O que eu faço?"), "operacoes");
  assert.equal(topAgent("Como solicito amostra para um cliente?"), "operacoes");
  assert.equal(topAgent("A seladora do cliente não está selando direito."), "operacoes");
  assert.equal(topAgent("Cliente quer 500 caixas com a logo dele. Dá pra fazer?"), "comercial");
  assert.equal(topAgent("Posso colar a lista de clientes no ChatGPT?"), "pessoas");
  assert.equal(topAgent("Quais EPIs são obrigatórios na produção?"), "pessoas");
  assert.equal(topAgent("Qual embalagem indicar para um restaurante que vende sopa?"), "produtos");
  assert.equal(topAgent("posso dividir minhas férias?"), "pessoas");
  assert.equal(topAgent("qual o desconto no pix e forma de pagamento"), "comercial");
  assert.equal(topAgent("a embalagem vai ao forno micro-ondas"), "produtos");
});

test("pergunta fora do domínio retorna pouco ou nada", () => {
  const hits = search("qual a capital da Austrália", { k: 3 });
  assert.ok(hits.length === 0 || hits[0].score < 1.5);
});
