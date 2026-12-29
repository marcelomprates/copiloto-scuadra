"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { AGENTS, AGENT_IDS, type AgentId } from "@/lib/agents.ts";

type Fonte = { docId: string; titulo: string; secao: string; origem: string };
type Mensagem = {
  id: string;
  role: "user" | "assistant";
  content: string;
  agente?: AgentId;
  roteamento?: { modo: string; metodo: string; motivo: string };
  fontes?: Fonte[];
  erro?: boolean;
};
type Conversa = { id: string; titulo: string; criadaEm: number; mensagens: Mensagem[] };

const STORAGE_KEY = "copiloto-scuadra:conversas";
const uid = () => Math.random().toString(36).slice(2, 10);

function carregar(): Conversa[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Conversa[]) : [];
  } catch {
    return [];
  }
}
function salvar(c: Conversa[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(c.slice(0, 30)));
  } catch {
    /* armazenamento indisponível: segue só em memória */
  }
}

export default function Home() {
  const [conversas, setConversas] = useState<Conversa[]>([]);
  const [atualId, setAtualId] = useState<string | null>(null);
  const [modo, setModo] = useState<"auto" | AgentId>("auto");
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [status, setStatus] = useState<{ provedor: string; modelo: string } | null>(null);
  const [menuAberto, setMenuAberto] = useState(false);
  const fimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setConversas(carregar());
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => {});
  }, []);

  const atual = useMemo(() => conversas.find((c) => c.id === atualId) ?? null, [conversas, atualId]);

  useEffect(() => {
    if (atual?.mensagens.length) fimRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [atual?.mensagens.length, carregando]);

  function atualizar(fn: (lista: Conversa[]) => Conversa[]) {
    setConversas((prev) => {
      const next = fn(prev);
      salvar(next);
      return next;
    });
  }

  async function enviar(pergunta: string) {
    const q = pergunta.trim();
    if (!q || carregando) return;
    setTexto("");

    let convId = atualId;
    const historico = (atual?.mensagens ?? [])
      .filter((m) => !m.erro)
      .map((m) => ({ role: m.role, content: m.content }));
    const msgUser: Mensagem = { id: uid(), role: "user", content: q };

    if (!convId) {
      convId = uid();
      const nova: Conversa = { id: convId, titulo: q.slice(0, 48), criadaEm: Date.now(), mensagens: [msgUser] };
      atualizar((l) => [nova, ...l]);
      setAtualId(convId);
    } else {
      const id = convId;
      atualizar((l) => l.map((c) => (c.id === id ? { ...c, mensagens: [...c.mensagens, msgUser] } : c)));
    }

    setCarregando(true);
    let resposta: Mensagem;
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pergunta: q, historico, agente: modo === "auto" ? undefined : modo }),
      });
      const data = await r.json();
      resposta = r.ok
        ? { id: uid(), role: "assistant", content: data.resposta, agente: data.agente, roteamento: data.roteamento, fontes: data.fontes }
        : { id: uid(), role: "assistant", content: data.erro ?? "Erro ao responder.", erro: true };
    } catch {
      resposta = { id: uid(), role: "assistant", content: "Sem conexão com o servidor.", erro: true };
    }
    const id = convId;
    atualizar((l) => l.map((c) => (c.id === id ? { ...c, mensagens: [...c.mensagens, resposta] } : c)));
    setCarregando(false);
  }

  function novaConversa() {
    setAtualId(null);
    setMenuAberto(false);
  }

  function apagar(id: string) {
    atualizar((l) => l.filter((c) => c.id !== id));
    if (atualId === id) setAtualId(null);
  }

  const agentesSugestao = modo === "auto" ? AGENT_IDS : [modo];

  return (
    <div className="app">
      <aside className={`sidebar ${menuAberto ? "aberta" : ""}`}>
        <div className="marca">
          <div className="logo">S</div>
          <div>
            <strong>Copiloto Scuadra</strong>
            <span>Assistente corporativo com IA</span>
          </div>
        </div>

        <button className="nova" onClick={novaConversa}>+ Nova conversa</button>

        <div className="secao-titulo">Agentes</div>
        <div className="agentes">
          <button aria-pressed={modo === "auto"} className={`agente-item ${modo === "auto" ? "ativo" : ""}`} onClick={() => setModo("auto")}>
            <span className="sigla" style={{ background: "#1f1e1b" }}>IA</span>
            <span>
              <strong>Automático</strong>
              <small>O roteador escolhe o especialista</small>
            </span>
            {modo === "auto" && <span className="check" aria-hidden>✓</span>}
          </button>
          {AGENT_IDS.map((id) => (
            <button key={id} aria-pressed={modo === id} className={`agente-item ${modo === id ? "ativo" : ""}`} onClick={() => setModo(id)}>
              <span className="sigla" style={{ background: AGENTS[id].cor }}>{AGENTS[id].sigla}</span>
              <span>
                <strong>{AGENTS[id].nome}</strong>
                <small>{AGENTS[id].resumo}</small>
              </span>
              {modo === id && <span className="check" aria-hidden>✓</span>}
            </button>
          ))}
        </div>

        <div className="secao-titulo">Histórico</div>
        <div className="historico">
          {conversas.length === 0 && <p className="vazio">Suas conversas ficam salvas neste navegador.</p>}
          {conversas.map((c) => (
            <div key={c.id} className={`conv ${c.id === atualId ? "ativa" : ""}`}>
              <button onClick={() => { setAtualId(c.id); setMenuAberto(false); }}>{c.titulo}</button>
              <button className="apagar" aria-label="Apagar conversa" onClick={() => apagar(c.id)}>×</button>
            </div>
          ))}
        </div>

        <div className="rodape-side">
          {status && (
            <span>
              Modelo: <code>{status.modelo}</code>
            </span>
          )}
          <span>Projeto acadêmico UniFECAF</span>
        </div>
      </aside>

      <main className="principal">
        <header className="topo">
          <button className="menu" onClick={() => setMenuAberto(!menuAberto)} aria-label="Abrir menu">☰</button>
          <div>
            {modo === "auto" ? (
              <span><strong>Modo automático</strong> — a pergunta é encaminhada ao agente certo</span>
            ) : (
              <span>Falando com <strong style={{ color: AGENTS[modo].cor }}>{AGENTS[modo].nome}</strong></span>
            )}
          </div>
        </header>

        <section className="mensagens">
          {!atual && (
            <div className="boas-vindas">
              <span className="dica">Respostas com base nos documentos da Scuadra</span>
              <h1>Olá! Como posso ajudar hoje?</h1>
              <p>
                Pergunte sobre produtos, condições comerciais, procedimentos (POPs) ou políticas internas da Scuadra.
                As respostas vêm da base de conhecimento da empresa, com as fontes citadas.
              </p>
              <div className="cartoes">
                {agentesSugestao.map((id) => (
                  <div key={id} className="cartao">
                    <div className="cartao-topo">
                      <span className="sigla" style={{ background: AGENTS[id].cor }}>{AGENTS[id].sigla}</span>
                      <strong>{AGENTS[id].nome}</strong>
                    </div>
                    {AGENTS[id].sugestoes.map((s) => (
                      <button key={s} className="sugestao" onClick={() => enviar(s)}>{s}</button>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {atual?.mensagens.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="msg user"><div className="bolha">{m.content}</div></div>
            ) : (
              <div key={m.id} className={`msg assistant ${m.erro ? "erro" : ""}`}>
                {m.agente && (
                  <div className="cabecalho-resposta">
                    <span className="sigla" style={{ background: AGENTS[m.agente].cor }}>{AGENTS[m.agente].sigla}</span>
                    <strong>{AGENTS[m.agente].nome}</strong>
                    {m.roteamento && (
                      <span className="rota" title={m.roteamento.motivo}>
                        {m.roteamento.modo === "manual" ? "escolhido por você" : m.roteamento.metodo === "llm" ? "roteado pela IA" : "roteado pela busca"}
                      </span>
                    )}
                  </div>
                )}
                <div className="conteudo">
                  <ReactMarkdown>{m.content}</ReactMarkdown>
                </div>
                {m.fontes && m.fontes.length > 0 && (
                  <details className="fontes">
                    <summary>
                      Fontes consultadas ({m.fontes.length})
                      {m.fontes.some((f) => f.origem === "simulada") && (
                        <span className="nota-academica">inclui dados simulados para fins acadêmicos</span>
                      )}
                    </summary>
                    <ol>
                      {m.fontes.map((f, i) => (
                        <li key={i}>
                          {f.titulo} — <em>{f.secao}</em>
                          {f.origem === "simulada" && <span className="tag">dados simulados</span>}
                        </li>
                      ))}
                    </ol>
                    <p className="nota-fontes">
                      Projeto acadêmico (UniFECAF). Produtos e condições comerciais vêm do conteúdo público da Scuadra; documentos com o selo
                      &quot;dados simulados&quot; são fictícios e não refletem procedimentos reais da empresa.
                    </p>
                  </details>
                )}
              </div>
            )
          )}

          {carregando && (
            <div className="msg assistant">
              <div className="digitando"><span /><span /><span /></div>
            </div>
          )}
          <div ref={fimRef} />
        </section>

        <form
          className="entrada"
          onSubmit={(e) => {
            e.preventDefault();
            enviar(texto);
          }}
        >
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                enviar(texto);
              }
            }}
            placeholder="Escreva sua pergunta…"
            aria-label="Sua pergunta"
            rows={1}
            maxLength={1000}
          />
          <button type="submit" disabled={!texto.trim() || carregando}>Enviar</button>
        </form>
        <p className="aviso">A IA pode errar. Confira as fontes antes de repassar ao cliente. Não cole dados pessoais.</p>
      </main>
    </div>
  );
}
