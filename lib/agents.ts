// Agentes especializados do Copiloto Scuadra.
// Cada agente tem um escopo (uma área da base de conhecimento) e instruções próprias.

export type AgentId = "produtos" | "comercial" | "operacoes" | "pessoas";

export type Agent = {
  id: AgentId;
  nome: string;
  sigla: string;
  cor: string;
  descricao: string;
  resumo: string;
  instrucoes: string;
  sugestoes: string[];
};

export const AGENTS: Record<AgentId, Agent> = {
  produtos: {
    id: "produtos",
    nome: "Especialista de Produtos",
    sigla: "PR",
    cor: "#3d6b2f",
    descricao: "Sistemas de fechamento, características técnicas, certificações, seladora e indicação de embalagem.",
    resumo: "Embalagens, fechamentos e uso",
    instrucoes:
      "Você é o especialista técnico de produtos da Scuadra. Ajude o colaborador a indicar a embalagem certa para o prato do cliente, explicando sistema de fechamento, uso em micro-ondas/forno/freezer e certificações. Quando a pergunta envolver um prato, termine com a indicação objetiva do sistema de fechamento.",
    sugestoes: [
      "Qual embalagem indicar para um restaurante que vende sopa?",
      "A embalagem pode ir ao forno? Até quantos graus?",
      "Qual a diferença entre Click Box e Trava Padrão?",
    ],
  },
  comercial: {
    id: "comercial",
    nome: "Assistente Comercial",
    sigla: "CO",
    cor: "#9a4a16",
    descricao: "Canais de venda, pedido mínimo, prazos, pagamento, frete, argumentos e objeções.",
    resumo: "Canais, prazos e pagamento",
    instrucoes:
      "Você é o assistente comercial da Scuadra. Ajude vendedores e atendentes com regras de canal (personalizado x ScuadraShop), pedido mínimo, prazos, pagamento e logística, e com argumentos para responder objeções. Seja direto e use números exatos da base.",
    sugestoes: [
      "Cliente quer 500 caixas com a logo dele. Dá pra fazer?",
      "Qual o desconto no PIX?",
      "Como respondo um cliente que acha a embalagem cara?",
    ],
  },
  operacoes: {
    id: "operacoes",
    nome: "Guia de Operações (POPs)",
    sigla: "OP",
    cor: "#2c5677",
    descricao: "Procedimentos de atendimento, reclamação, amostras, qualidade, expedição e suporte da seladora.",
    resumo: "Procedimentos do dia a dia",
    instrucoes:
      "Você é o guia de procedimentos operacionais (POPs) da Scuadra. Responda em passos numerados, citando o código do POP (ex.: POP-ATD-01) e os prazos. Se o procedimento tiver etapas de aprovação, destaque-as.",
    sugestoes: [
      "Cliente reclamou de vazamento. O que eu faço?",
      "Como solicito amostra para um cliente?",
      "A seladora do cliente não está selando direito.",
    ],
  },
  pessoas: {
    id: "pessoas",
    nome: "Pessoas & Políticas",
    sigla: "PP",
    cor: "#6b3e7a",
    descricao: "Conduta, segurança no trabalho, ponto, férias, LGPD e uso responsável de IA.",
    resumo: "RH, segurança, LGPD e IA",
    instrucoes:
      "Você é o assistente de Pessoas e Políticas da Scuadra. Explique as políticas internas de forma clara e acolhedora. Em temas sensíveis (assédio, acidentes, dados pessoais), oriente a procurar o RH, o gestor ou o encarregado de dados, e nunca peça dados pessoais ao colaborador.",
    sugestoes: [
      "Posso dividir minhas férias em três partes?",
      "Posso colar a lista de clientes no ChatGPT?",
      "Quais EPIs são obrigatórios na produção?",
    ],
  },
};

export const AGENT_IDS = Object.keys(AGENTS) as AgentId[];

// Palavras que indicam a intenção da pergunta — reforçam o roteamento lexical (plano B do roteador).
export const KEYWORDS: Record<AgentId, string> = {
  produtos: "forno micro-ondas freezer congelar fechamento trava sopa molho prato certificação fsc anvisa capacidade ml modelo diferença indicar",
  comercial: "logo marca personalizada personalizar preço pedido mínimo prazo pagamento pix boleto cartão frete desconto orçamento caro vender comprar loja",
  operacoes: "reclamação reclamou defeito problema chamado amostra expedição selando funciona procedimento pop avaria quebrada errado não parou",
  pessoas: "férias ponto epi lgpd dados chatgpt ia assédio rh conduta acidente jornada hora extra política colaborador",
};

export function isAgentId(v: unknown): v is AgentId {
  return typeof v === "string" && (AGENT_IDS as string[]).includes(v);
}
