# PRD — MCP Server DevReview (estado mínimo + Inspector)

> **Documento de implementação para Claude Code (Opus 5).**
> Escopo fechado: entregue exatamente o que está em "Requisitos", nada além.
> Se algo aqui conflitar com o código real do repositório, o código vence — pare e reporte a divergência antes de improvisar.

---

## 1. Contexto

`devreview` é um monorepo npm workspaces (`apps/*`) usado como projeto base do curso "MCP: Conectando o Agent ao Mundo Real".

Estado atual, já verificado:

| Item | Estado |
| --- | --- |
| `apps/web` | React 18 + Vite 5, roda em `http://localhost:5173`, lê do Supabase local |
| `supabase/` | Stack local no ar (API `54321`, DB `54322`, Studio `54323`), migrations + seed aplicados |
| `apps/mcp-server` | **Stub.** `src/index.ts` contém apenas 3 linhas de comentário |
| Deps do mcp-server | Já declaradas e instaladas (hoisted na raiz): `@modelcontextprotocol/sdk@1.29.0`, `zod@3.25.76`, `@types/node@22`, `typescript@5.6` |
| `apps/mcp-server/tsconfig.json` | Pronto: `target ES2022`, `module NodeNext`, `outDir ./build`, `rootDir ./src`, `strict` |
| `apps/mcp-server/package.json` | Pronto: `"type": "module"`, `bin`, scripts `build` / `dev` / `inspector` |

Domínio da aplicação (4 tabelas, `team_id` fixo `11111111-1111-1111-1111-111111111111`):
`teams`, `review_rules` (categoria, regra, severidade, ativa), `review_history` (PR, repo, issues), `adrs` (título, contexto, decisão, status).

## 2. Objetivo

Sair do stub e chegar ao **menor MCP server que funcione de ponta a ponta**, conectado ao MCP Inspector via STDIO, com uma tool mockada validada por Zod — para explorar os conceitos do protocolo (handshake, `tools/list`, `tools/call`, schema de entrada) sem nenhuma dependência de I/O real.

**Critério de sucesso único:** abrir o Inspector no navegador, ver a tool listada, executá-la com e sem argumento e receber a resposta mockada.

## 3. Fora de escopo (NÃO implemente)

- Qualquer query ao Supabase a partir do MCP server — os dados desta fase são **mock literal em código**.
- Transporte HTTP / SSE / Streamable HTTP. Apenas **STDIO**.
- Resources, prompts, sampling, roots, elicitation, notificações de mudança de lista.
- Autenticação, rate limit, cache, telemetria, logging estruturado em arquivo.
- Testes automatizados, CI, Dockerfile, publicação em registry.
- Qualquer alteração em `apps/web`, `supabase/` ou nas migrations.
- Refatorar o stub para múltiplos arquivos/camadas. Nesta fase, **um arquivo só**.

## 4. Restrições técnicas (obrigatórias)

**R1 — stdout é do protocolo, não seu.**
Em STDIO, o stdout carrega frames JSON-RPC. `console.log` em qualquer ponto do servidor corrompe a sessão. Todo diagnóstico vai para stderr (`console.error`). Isso vale inclusive para logs temporários de debug.

**R2 — ESM com extensão explícita.**
O pacote é `"type": "module"` com `moduleResolution: NodeNext`. Imports internos e do SDK levam `.js` no caminho (ex.: `@modelcontextprotocol/sdk/server/stdio.js`), inclusive em arquivos `.ts`.

**R3 — Zod 3.**
Mantenha `zod@^3.24.4` conforme já declarado. Não faça upgrade para Zod 4 nesta fase; o schema das tools é escrito no formato que a versão instalada do SDK espera.

**R4 — Verifique a API do SDK antes de escrever.**
A superfície do `@modelcontextprotocol/sdk` mudou entre minors. Antes de codificar, leia os tipos instalados:

```bash
ls node_modules/@modelcontextprotocol/sdk/dist/esm/server/
```

Use a API de registro de tools que a versão **1.29.0** expõe (`McpServer` + método de registro com `inputSchema` em shape Zod). Não copie assinatura de tutorial antigo (`setRequestHandler` manual) sem conferir.

**R5 — Node 20+.** Ambiente atual: Node 24.12.0, npm 11.6.2.

## 5. Requisitos

### RF-01 — Servidor mínimo em `apps/mcp-server/src/index.ts`

Substituir o stub por um servidor que:

1. Instancie `McpServer` com `name: "devreview"` e `version: "1.0.0"`.
2. Declare a capability de `tools`.
3. Conecte-se via `StdioServerTransport`.
4. Escreva **uma** linha em stderr após conectar (ex.: `DevReview MCP server rodando em stdio`) para servir de sinal de vida no Inspector.
5. Trate falha de `connect` encerrando com `process.exit(1)` após logar em stderr.

**Aceite:** `node build/index.js` sobe, não imprime nada em stdout e permanece aguardando stdin.

### RF-02 — Uma tool mockada com validação Zod

Nome: `listar_regras`.
Descrição: algo como "Lista as regras de code review do time (dados mockados)".

Input schema (Zod, todos opcionais):

| Campo | Tipo | Regra |
| --- | --- | --- |
| `categoria` | enum | `style` \| `architecture` \| `security` \| `performance` — opcional |

Comportamento:

- Array mockado **em constante no próprio arquivo**, com 4 a 6 regras espelhando o vocabulário real do seed (`supabase/seed.sql`): campos `categoria`, `regra`, `severidade` (`error` \| `warning` \| `info`), `ativa`.
- Sem `categoria`: devolve todas.
- Com `categoria`: devolve só as daquela categoria; se nenhuma bater, devolve conteúdo textual dizendo que não há regras para a categoria — **não lance erro**.
- Retorno no formato de content do MCP: um item `type: "text"` com o resultado legível (texto formatado ou JSON serializado — escolha um e seja consistente).

**Aceite:** no Inspector, `listar_regras` aparece com o campo `categoria` como enum de 4 valores; chamada sem argumentos retorna todas; com `categoria: "security"` retorna só as de segurança; com valor inválido o próprio SDK rejeita antes do handler.

### RF-03 — Scripts de execução

`apps/mcp-server/package.json` já tem `build`, `dev` e `inspector`. Não reescreva o que funciona. Adicione na **raiz** do monorepo dois atalhos:

```json
"mcp:build": "npm -w apps/mcp-server run build",
"mcp:inspector": "npm -w apps/mcp-server run inspector"
```

**Aceite:** `npm run mcp:build` gera `apps/mcp-server/build/index.js`.

### RF-04 — Executável

Adicionar shebang `#!/usr/bin/env node` na primeira linha de `src/index.ts` (o `bin` do package.json aponta para `./build/index.js`). Se o build não preservar a permissão de execução, documente o `chmod +x` no README do pacote — não adicione script de postbuild.

### RF-05 — Inspector funcional

O script `inspector` já existe: `npx @modelcontextprotocol/inspector build/index.js`.

Requisito: **rodar o build antes** e validar que o Inspector conecta. O Inspector sobe uma UI (porta padrão `6274`) e um proxy (`6277`); versões recentes exigem token de sessão e imprimem no terminal a URL já preenchida — use a URL impressa, não `localhost:6274` cru.

**Aceite (roteiro manual, execute e reporte o resultado):**

1. `npm run mcp:build`
2. `npm run mcp:inspector`
3. Abrir a URL impressa → Connect → aba **Tools** → **List Tools**
4. `listar_regras` sem argumentos → resposta com todas as regras
5. `listar_regras` com `categoria = security` → resposta filtrada

### RF-06 — Servidor MCP oficial da Supabase registrado ao lado

> **Errata (pós-implementação):** a documentação oficial passou a usar o endpoint hospedado
> `https://mcp.supabase.com/mcp?project_ref=...` com OAuth 2.1, em vez do pacote stdio via
> `npx` com Personal Access Token. O registro foi movido para o `.mcp.json` da raiz
> (gitignored, com modelo em `.mcp.json.example`) e o `mcp.example.json` deste requisito
> deixou de existir.

Objetivo pedagógico: ter um servidor de referência, pronto e maduro, para comparar com o nosso no Inspector.

Criar `apps/mcp-server/mcp.example.json` (arquivo de exemplo, versionado) com as duas entradas:

- `devreview` → `command: "node"`, `args: ["apps/mcp-server/build/index.js"]`
- `supabase` → `command: "npx"`, `args: ["-y", "@supabase/mcp-server-supabase@latest", "--read-only", "--project-ref=<SEU_PROJECT_REF>"]`, com `SUPABASE_ACCESS_TOKEN` vindo de variável de ambiente

**Restrições deste requisito:**

- **Nunca** escreva token real no arquivo. Placeholder + instrução de exportar `SUPABASE_ACCESS_TOKEN` no shell.
- Confirme as flags reais antes de escrever: `npx -y @supabase/mcp-server-supabase@latest --help`. Se alguma flag do exemplo acima não existir na versão atual, use a real e registre a diferença no relatório final.
- Documente explicitamente no arquivo/README: **o servidor oficial fala com a API cloud da Supabase (precisa de Personal Access Token e project ref), não com o stack local em `127.0.0.1:54321`.** Ele é referência de exploração; o nosso servidor continua 100% mock e local.
- Não adicione `@supabase/mcp-server-supabase` como dependência do `package.json` — ele roda via `npx`, sem entrar no `node_modules` do projeto.

### RF-07 — README do pacote

`apps/mcp-server/README.md` curto (≤ 40 linhas): o que é, como buildar, como abrir o Inspector, o aviso do stdout (R1) e como registrar os dois servidores num cliente MCP.

## 6. Plano de verificação

Além do roteiro visual do RF-05, faça o smoke test de protocolo por stdin — ele prova o handshake sem UI:

```bash
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"smoke","version":"0"}}}' \
  '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"listar_regras","arguments":{"categoria":"security"}}}' \
  | node apps/mcp-server/build/index.js
```

Esperado: 3 respostas JSON-RPC em stdout (ids 1, 2, 3), `tools/list` contendo `listar_regras` com o enum de categorias, e o `tools/call` retornando só as regras de segurança. Qualquer texto não-JSON em stdout = violação de R1.

Se a versão de `protocolVersion` for rejeitada, use a que o SDK 1.29.0 declara como suportada — consulte a constante no próprio pacote em vez de tentar valores no escuro.

## 7. Definition of Done

- [ ] `apps/mcp-server/src/index.ts` implementado (RF-01, RF-02, RF-04) — arquivo único
- [ ] `npm run mcp:build` compila sem erro de TypeScript em modo `strict`
- [ ] Smoke test da seção 6 passa, com stdout contendo **apenas** JSON-RPC
- [ ] Inspector conecta, lista e executa a tool nos dois cenários do RF-05
- [ ] `mcp.example.json` criado, sem segredo, com flags confirmadas via `--help`
- [ ] `README.md` do pacote criado
- [ ] Nada fora de `apps/mcp-server/` alterado, exceto os 2 scripts da raiz (RF-03)
- [ ] Relatório final informa: versão exata do SDK usada, API de registro escolhida, divergências encontradas entre este PRD e a realidade das libs

## 8. Riscos e armadilhas conhecidas

| Risco | Mitigação |
| --- | --- |
| `console.log` de debug quebra a sessão silenciosamente | R1 — stderr sempre; o smoke test detecta |
| API do SDK diferente do tutorial/memória | R4 — ler os tipos instalados antes de escrever |
| Import sem `.js` em NodeNext → erro só em runtime | R2 — conferir no build |
| Inspector "não conecta" por token de sessão | Usar a URL completa impressa no terminal |
| Confundir servidor oficial da Supabase com o stack local | RF-06 — documentar que ele é cloud-only |
| Escopo escorregando para tools reais no banco | Seção 3 — mock literal; Supabase entra em módulo futuro |

## 9. Próximo módulo (contexto, não implemente)

O `@supabase/supabase-js` já está declarado no pacote justamente para a fase seguinte, quando `listar_regras` passa a consultar `review_rules` de verdade filtrando por `team_id`, e novas tools cobrem `review_history` e `adrs`. Nesta entrega ele permanece instalado e **não importado**.
