import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { supabase } from "../db/supabase.js";

export function registerRecordReviewTools(server: McpServer) {
  server.registerTool(
    "record_review_history",
    {
      title: "Record Review History",
      description:
        "Records the outcome of a completed PR review into the team's review history " +
        "(review_history table): PR, repo, number of issues found and a short summary. " +
        "Call this exactly once, at the end of a review, after the findings are final.",
      inputSchema: {
        team_id: z.string().uuid().describe("UUID of the team (from the teams table)"),
        pr_url: z.string().url().describe("Full URL of the reviewed pull request"),
        pr_number: z.number().int().positive().describe("Pull request number"),
        repo: z
          .string()
          .min(1)
          .describe('Repository in "owner/name" form (e.g., "alura/devreview")'),
        issues_found: z
          .number()
          .int()
          .min(0)
          .describe("Total number of issues/violations raised in the review"),
        review_summary: z
          .string()
          .min(1)
          .max(2000)
          .describe("One or two sentences summarizing the review outcome"),
      },
    },
    async ({ team_id, pr_url, pr_number, repo, issues_found, review_summary }) => {
      const { data, error } = await supabase
        .from("review_history")
        .insert({ team_id, pr_url, pr_number, repo, issues_found, review_summary })
        .select("id, reviewed_at")
        .single();

      if (error) {
        throw new Error(`Failed to record review history: ${error.message}`);
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              recorded: true,
              id: data.id,
              reviewed_at: data.reviewed_at,
            }),
          },
        ],
      };
    }
  );
}
