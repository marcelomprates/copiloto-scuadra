# Como a IA participou do desenvolvimento

Registro do processo de construção do Copiloto Scuadra com desenvolvimento assistido por IA. Ferramenta principal: **Claude (Anthropic)**, usado como parceiro de desenvolvimento em uma conversa com acesso a arquivos locais, terminal e navegador. Este registro serve de evidência para a Parte Prática do trabalho.

## Divisão de papéis

| Decisão / tarefa | Quem |
|---|---|
| Escolha do caso (Scuadra, só conteúdo público) | Marcelo |
| Escolha da stack (código próprio em vez de Lovable) | Marcelo, a partir de opções apresentadas pela IA |
| Diferencial escolhido (agentes especializados) | Marcelo |
| Leitura do enunciado e checklist de entregáveis | IA |
| Redação da base de conhecimento | IA, a partir do conteúdo público do site; revisão do Marcelo |
| Arquitetura (roteador + agentes + RAG com BM25) | IA, aprovada pelo Marcelo |
| Código, testes, correções, README | IA |
| Chave de API, repositório, deploy, prints finais, vídeo | Marcelo |

## Linha do tempo

### 1. Entendimento do enunciado
A IA leu o PDF do enunciado direto da pasta do Marcelo, resumiu os três entregáveis e levantou as decisões que mudariam o projeto: caso da empresa, stack, prazo e diferenciais. Essas perguntas foram feitas **antes** de escrever qualquer código.

### 2. Gerenciamento de contexto
- A IA usou uma *skill* de conhecimento da Scuadra (base com o conteúdo público do site e da loja online), criada antes pelo Marcelo, como fonte para a base de conhecimento.
- A memória do projeto guardou o padrão das entregas anteriores do curso (teoria + prática + pitch, limite de 4 minutos), e o plano já veio nesse formato.
- O acesso à pasta local funcionou via **MCP** (Model Context Protocol): o assistente lista e lê arquivos do computador do usuário com permissão explícita.

### 3. Base de conhecimento
A IA escreveu 11 documentos em markdown separados por área. Para não expor informação interna real, a regra foi: conteúdo público reescrito e conteúdo interno (POPs e políticas) com **dados simulados, marcados como tal** no cabeçalho de cada arquivo.

### 4. Arquitetura e código
Prompt-base da etapa (resumo): *"Copiloto corporativo da Scuadra em Next.js, com agentes especializados por área, resposta baseada só na base de conhecimento, citando fontes, chave de API só no servidor e modo de demonstração sem chave."*

Decisões técnicas propostas pela IA:
- **BM25 em vez de embeddings**: base pequena, sem custo de API de embeddings, resultado explicável e testável.
- **Roteador com plano B**: o LLM classifica em JSON; se falhar, entra um roteador lexical determinístico.
- **Provedor trocável** (Gemini, Claude ou modo demonstração) por variável de ambiente.

### 5. Testes e depuração com IA
A IA escreveu testes automatizados (`tests/retrieval.test.ts`) com perguntas reais de cada agente. Os testes acharam dois problemas, corrigidos na sequência:

1. **"Cliente reclamou de vazamento" ia para o agente de Produtos.** Causa: a radicalização não ligava "reclamou" a "reclamação". Correção: radicalização por prefixo de 6 letras.
2. **"A seladora não está selando" e "500 caixas com a logo" também caíam na área errada.** Causa: a palavra "não" era descartada e não havia sinal de intenção. Correção: palavras de intenção por agente (`KEYWORDS`) somadas à pontuação.

Resultado: 12 perguntas de roteamento passando.

### 6. Revisão visual
A IA subiu o app localmente, abriu no navegador automatizado (Playwright) em tamanho de desktop e de celular, tirou screenshots e checou erros de console. Isso achou mais dois ajustes: a tela inicial abria rolada para baixo no celular e a descrição dos agentes na barra lateral estava cortada. Os dois foram corrigidos.

## Benefícios observados
- Do enunciado ao app funcionando com testes em uma única sessão de trabalho.
- Os testes e a revisão visual automatizada acharam erros que passariam despercebidos numa demonstração rápida.

## Limitações observadas
- A IA dependeu de decisões humanas no começo (caso, stack, escopo); sem elas teria construído algo genérico.
- Nomes de modelos mudam rápido: foi preciso pesquisar o nome atual do modelo Gemini.
- O roteador lexical precisou de ajuste fino (palavras de intenção), um sinal de que regra fixa não substitui o LLM; ela é só o plano B.
- A IA não cria contas, não cadastra chaves de API e não publica sozinha: essas etapas ficam com o desenvolvedor.
- Modelos recém-lançados podem ficar instáveis na camada gratuita (sobrecarga e demora): a aplicação precisa de plano B.
- Sem acesso de escrita ao GitHub, cada correção da IA dependeu de um `git push` do desenvolvedor.

### 7. Publicação e depuração em produção

A publicação levou seis ciclos de "IA corrige, desenvolvedor sobe, IA testa no ar". A IA criou o repositório no GitHub pelo navegador, com a autorização do Marcelo, acompanhou cada deploy na Vercel e leu os logs de erro.

| Problema encontrado | Como a IA diagnosticou | Correção |
|---|---|---|
| Nome do modelo Gemini desatualizado | Consultou a página oficial de modelos | Troca para um modelo estável da lista atual |
| A Vercel não achava o repositório | Leu as requisições da página: "Bad credentials" do GitHub | Conectar o GitHub como forma de login da conta Vercel |
| Build bloqueado pela Vercel | Mensagem de versão vulnerável do Next.js (CVE-2025-66478) | Atualização para o Next.js 16.5.3; `npm audit` com 0 vulnerabilidades |
| Resposta lenta e com texto do raciocínio interno do modelo | Testou a pergunta no app publicado | Nível de raciocínio baixo e descarte do texto de raciocínio |
| Modelo sobrecarregado (erro 503) e respostas que não chegavam | Logs da Vercel com o erro exato | Limite de tempo, modelo reserva e resposta de reserva com o trecho da base |

No fim, as perguntas da demonstração responderam em poucos segundos com o `gemini-3.5-flash-lite`, citando as fontes. A pergunta fora da base ("Qual a capital da Austrália?") foi recusada corretamente.

### 8. Ajustes pedidos pelo desenvolvedor

- Telefone geral no lugar do celular do suporte técnico.
- Documentos internos marcados como **dados simulados**, com a nota de projeto acadêmico na área de fontes de cada resposta.
- Visual do Scuadra Kit (projeto de UX/UI da mesma graduação).
