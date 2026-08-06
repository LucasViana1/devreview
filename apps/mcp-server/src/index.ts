#!/usr/bin/env node
// DevReview MCP Server
// Estado mínimo: uma tool mockada, transporte STDIO, sem acesso ao Supabase.
// Módulo 4: tools reais conectadas ao Supabase

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// IMPORTANTE: em STDIO o stdout carrega os frames JSON-RPC.
// Todo log vai para stderr (console.error) — console.log corrompe a sessão.

const CATEGORIAS = ["style", "architecture", "security", "performance"] as const;

type Categoria = (typeof CATEGORIAS)[number];

interface RegraMock {
  categoria: Categoria;
  regra: string;
  severidade: "error" | "warning" | "info";
  ativa: boolean;
}

/** Mock espelhando o vocabulário do seed real (`supabase/seed.sql`). */
const REGRAS_MOCK: RegraMock[] = [
  {
    categoria: "security",
    regra: "Nunca expor chaves de API ou tokens em código-fonte",
    severidade: "error",
    ativa: true,
  },
  {
    categoria: "security",
    regra: "Validar e sanitizar todos os inputs do usuário",
    severidade: "warning",
    ativa: true,
  },
  {
    categoria: "architecture",
    regra: "Separar lógica de negócio da camada de apresentação",
    severidade: "error",
    ativa: true,
  },
  {
    categoria: "performance",
    regra: "Evitar renderizações desnecessárias em componentes React",
    severidade: "warning",
    ativa: true,
  },
  {
    categoria: "style",
    regra: "Usar nomenclatura camelCase para variáveis e funções",
    severidade: "warning",
    ativa: true,
  },
  {
    categoria: "style",
    regra: "Documentar funções públicas com JSDoc",
    severidade: "info",
    ativa: false,
  },
];

const server = new McpServer(
  { name: "devreview", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.registerTool(
  "listar_regras",
  {
    title: "Listar regras de review",
    description:
      "Lista as regras de code review do time (dados mockados). " +
      "Opcionalmente filtra por categoria.",
    inputSchema: {
      categoria: z
        .enum(CATEGORIAS)
        .optional()
        .describe("Filtra as regras por categoria. Omita para trazer todas."),
    },
  },
  async ({ categoria }) => {
    const regras = categoria
      ? REGRAS_MOCK.filter((r) => r.categoria === categoria)
      : REGRAS_MOCK;

    if (regras.length === 0) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Nenhuma regra cadastrada para a categoria "${categoria}".`,
          },
        ],
      };
    }

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(regras, null, 2),
        },
      ],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("DevReview MCP server rodando em stdio");
}

main().catch((erro) => {
  console.error("Falha ao iniciar o DevReview MCP server:", erro);
  process.exit(1);
});
