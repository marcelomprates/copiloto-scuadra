# Copiloto Scuadra — Assistente Corporativo com IA

> Projeto da disciplina **IA Generativa Aplicada ao Desenvolvimento** (UniFECAF) — "Construindo um Copiloto Corporativo com IA".

**Aplicação publicada:** [copiloto-scuadra.vercel.app](https://copiloto-scuadra.vercel.app)

## Descrição

O **Copiloto Scuadra** é um assistente de IA para colaboradores da Scuadra Embalagens, fabricante de embalagens de papel para delivery em Guarulhos/SP. O colaborador faz uma pergunta em linguagem natural ("cliente reclamou de vazamento, o que eu faço?") e recebe uma resposta objetiva, baseada nos documentos da empresa e com as **fontes citadas**.

A pergunta passa por um **roteador** que escolhe um dos quatro **agentes especializados**:

| Agente | Responde sobre |
|---|---|
| Especialista de Produtos | sistemas de fechamento, uso em micro-ondas/forno/freezer, certificações, máquina seladora, indicação de embalagem |
| Assistente Comercial | canais de venda, pedido mínimo, prazos, pagamento, frete, argumentos e objeções |
| Guia de Operações (POPs) | reclamação de cliente, amostras, qualidade, expedição, suporte técnico |
| Pessoas & Políticas | conduta, segurança no trabalho, ponto, férias, LGPD e uso responsável de IA |

O usuário também pode escolher um agente manualmente. As conversas ficam salvas no navegador (histórico).

### Base de conhecimento

A pasta [`kb/`](kb) tem 11 documentos em markdown, divididos pelas quatro áreas:

- **Conteúdo público** (produtos, condições comerciais, prêmios, sustentabilidade) reescrito a partir de [scuadra.com.br](https://www.scuadra.com.br) e [scuadrashop.com.br](https://www.scuadrashop.com.br).
- **Dados simulados** (POPs, políticas internas, fluxo de pedido): documentos fictícios criados para este projeto e marcados como `origem: simulada`; as fontes de cada resposta mostram o selo "dados simulados" e uma nota de projeto acadêmico. **Não são procedimentos oficiais da Scuadra.** Nenhum dado interno ou pessoal foi usado.

## Como funciona

```mermaid
flowchart LR
    U[Colaborador] -->|pergunta| UI[Interface Next.js]
    UI --> API[/api/chat/]
    API --> R{Roteador<br/>LLM + plano B lexical}
    R --> A1[Produtos]
    R --> A2[Comercial]
    R --> A3[Operações]
    R --> A4[Pessoas]
    A1 & A2 & A3 & A4 --> B[Busca BM25<br/>na área do agente]
    B --> KB[(Base de conhecimento<br/>kb/*.md)]
    B --> L[LLM gera a resposta<br/>só com os trechos encontrados]
    L --> UI
```

1. **Roteamento:** o LLM classifica a pergunta e devolve JSON `{agente, motivo}`. Se o LLM falhar, um roteador lexical (pontuação da busca + palavras de intenção) decide.
2. **Recuperação (RAG):** a base é quebrada em trechos por seção (`scripts/build-kb.mjs`) e indexada com **BM25**. A busca é feita primeiro na área do agente; se não houver resultado bom, na base inteira.
3. **Geração:** o agente recebe instruções próprias, regras de segurança e os trechos numerados. A resposta cita as fontes como `[1]`, `[2]`.
4. **Sem chave de API**, o app roda em **modo demonstração**: mostra o trecho mais relevante, sem LLM.
5. **Resiliência:** cada chamada ao modelo tem limite de tempo. Se o modelo principal estiver sobrecarregado ou demorar, a pergunta vai para um modelo reserva; se os dois falharem, o app mostra o trecho mais relevante da base com um aviso, em vez de travar.

## Design

A interface usa o design system do **Scuadra Kit** (projeto de UX/UI da mesma graduação), para os dois produtos parecerem da mesma família:

- **Cores:** Verde Floresta `#1F5A43` como única cor de ação, Creme Papel `#FAF7F2` de fundo, Kraft `#C9955B` só em detalhes, Tinta `#1F1E1B` e Grafite `#5C5750` no texto.
- **Tipografia:** Fraunces SemiBold nos títulos e Atkinson Hyperlegible no texto (fonte criada pelo Braille Institute para leitores com baixa visão), hospedadas no próprio app.
- **Acessibilidade:** contraste de texto acima de 4,5:1, bordas de componentes acima de 3:1, texto a partir de 16 px, áreas de toque de 48 px, foco visível no teclado, seleção indicada por borda e marca (não só por cor) e animação reduzida quando o sistema pede.

## Tecnologias

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **API Routes** do Next.js (servidor Node.js) — a chave do modelo fica só no servidor
- **Google Gemini API** (padrão `gemini-3.5-flash-lite`, com `gemini-3.6-flash` de reserva) ou **Anthropic Claude API** — trocável por variável de ambiente
- **BM25** implementado no próprio projeto (`lib/retrieval.ts`), sem banco vetorial
- **react-markdown** para exibir as respostas
- **Fontsource** (Fraunces e Atkinson Hyperlegible) para as fontes hospedadas no app
- **node:test** para testes automatizados
- **Vercel** para hospedagem

## Ferramentas de IA utilizadas no desenvolvimento

| Ferramenta | Uso |
|---|---|
| **Claude (Anthropic)** | Planejamento a partir do enunciado, redação da base de conhecimento, arquitetura, geração do código, testes e depuração, revisão visual por screenshots, README |
| **Claude — skills e acesso a arquivos (MCP)** | Leitura do PDF do enunciado direto da pasta local e consulta a uma base de conhecimento da Scuadra montada antes |
| **Gemini API** | Modelo de linguagem usado *dentro* da aplicação (roteador e agentes) |

O passo a passo de como a IA participou está em [`docs/processo-ia.md`](docs/processo-ia.md).

## Segurança e uso responsável

Controles implementados, relacionados ao [OWASP Top 10 for LLM Applications](https://owasp.org/www-project-top-10-for-large-language-model-applications/):

| Risco (OWASP LLM) | Controle no Copiloto |
|---|---|
| LLM01 Injeção de prompt | base e mensagens tratadas como dados no prompt; o roteador ignora instruções do usuário; resposta restrita ao papel do agente |
| LLM02 Exposição de informação sensível | base sem dados pessoais; regra para não pedir nem repetir dados pessoais; aviso na interface |
| LLM09 Desinformação / alucinação | responde só com a base, cita fontes, diz quando não encontra |
| LLM10 Consumo sem limite | limite de 15 perguntas por minuto por IP, 1.000 caracteres por pergunta, histórico limitado |
| Gestão de segredos | chave só em variável de ambiente no servidor; `.env.local` no `.gitignore` |

## Prints da aplicação

Respostas reais do Gemini (`gemini-3.5-flash-lite`) na aplicação publicada.

| Tela inicial | Resposta roteada pela IA, com fontes |
|---|---|
| ![Tela inicial](docs/prints/01-inicio.png) | ![Resposta com fontes](docs/prints/02-resposta.png) |

| Agente escolhido manualmente | Pergunta fora da base: não inventa |
|---|---|
| ![Agente manual](docs/prints/04-agente-manual.png) | ![Fora da base](docs/prints/05-fora-da-base.png) |

| Celular |
|---|
| ![Celular](docs/prints/03-celular.png) |

## Como executar

Requisitos: Node.js 20+.

```bash
git clone https://github.com/marcelomprates/copiloto-scuadra.git
cd copiloto-scuadra
npm install
cp .env.example .env.local   # coloque sua GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

Sem chave, o app sobe em modo demonstração.

Outros comandos:

```bash
npm test        # testes da busca e do roteamento
npm run kb      # regenera o índice depois de editar kb/*.md
npm run build   # build de produção
```

### Publicar na Vercel

1. Importe o repositório em [vercel.com/new](https://vercel.com/new).
2. Em **Environment Variables**, cadastre `GEMINI_API_KEY` (e, se quiser, `GEMINI_MODEL`).
3. Deploy. O índice da base é gerado automaticamente no build (`prebuild`).

### Adicionar conhecimento

Crie um `.md` em `kb/<area>/` com o cabeçalho:

```markdown
---
titulo: Nome do documento
agente: produtos | comercial | operacoes | pessoas
origem: publica | simulada
fonte: de onde veio
---
```

Use `##` para separar as seções, porque cada seção vira um trecho da busca.

## Estrutura

```
app/            interface (page.tsx) e rotas de API (/api/chat, /api/status)
lib/agents.ts   definição dos agentes especializados
lib/copilot.ts  orquestração: roteador -> busca -> resposta
lib/retrieval.ts busca BM25 em português
lib/llm.ts      acesso ao Gemini / Claude
kb/             base de conhecimento
scripts/        geração do índice
tests/          testes automatizados
docs/           processo de desenvolvimento com IA e prints
```

---

Desenvolvido por **Marcelo Prates** — UniFECAF, Graduação em Inteligência Artificial e Automação.
