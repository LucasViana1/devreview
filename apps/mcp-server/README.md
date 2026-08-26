# DevReview MCP Server

MCP server do DevReview no **estado mínimo**: uma tool mockada (`listar_regras`), transporte
STDIO e nenhum acesso ao banco. Os dados reais do Supabase entram em módulos posteriores.

## Build

```bash
npm run mcp:build
```

Gera `build/index.js`. O `bin` do pacote aponta para esse arquivo; o `tsc` não marca o
arquivo como executável, então para rodá-lo direto (`./build/index.js`) use antes:

```bash
chmod +x apps/mcp-server/build/index.js
```

Rodar via `node build/index.js` — como o Inspector faz — dispensa isso.

## Inspector

```bash
npm run mcp:build && npm run mcp:inspector
```

Sobe a UI em `6274` e o proxy em `6277`, imprimindo no terminal uma URL já com o token de
sessão. **Use a URL impressa** — abrir `localhost:6274` cru falha na autenticação.
Na UI: Connect → aba Tools → List Tools → executar `listar_regras` (com e sem `categoria`).

O script passa `--config inspector.config.json --server devreview`, então os campos Command
(`node`) e Arguments (`build/index.js`) já vêm preenchidos — é só clicar em Connect. Para
apontar para outro servidor, edite `inspector.config.json` ou use o botão "Servers File" na
própria UI.

O script está fixado na linha **v1** (`@v1-latest`), que tem a UI clássica com as abas
Resources / Prompts / Tools. A v2 (`@latest`) trata um servidor passado por argumento como
"read-only session" e não expõe a aba Tools nesse modo — nela o fluxo é subir sem argumento
(`npx @modelcontextprotocol/inspector`) e cadastrar o servidor pelo catálogo da própria UI.

## Aviso: stdout é do protocolo

Em STDIO o stdout carrega os frames JSON-RPC. Um `console.log` em qualquer ponto do servidor
corrompe a sessão sem erro visível. Todo diagnóstico vai para stderr (`console.error`).

## Registrar em um cliente MCP

O `.mcp.json` da raiz do repositório traz as duas entradas: o `devreview` (este servidor, por
STDIO) e o `supabase` (servidor oficial, pelo endpoint hospedado). Ele é gitignored — parta
do `.mcp.json.example`:

```bash
cp .mcp.json.example .mcp.json   # e troque <SEU_PROJECT_REF>
```

O servidor oficial da Supabase autentica por **OAuth 2.1** em `https://mcp.supabase.com/mcp`,
sem token em disco. Para deixá-lo sem escrita, acrescente `&read_only=true` na url.
