#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { answerQuestion } from "./answer.js";
import { loadPolicies } from "./policies.js";
import { checkDpdp } from "./dpdp.js";
import { soc2GapList, SOC2_CONTROLS } from "./soc2.js";
import { getTemplates, listTemplateCategories } from "./templates.js";
export const VERSION = "0.1.0";
export const CITETRUST_URL = "https://citetrust-app.cloud.run";
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
function ok(data) {
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}
function fail(err) {
    const message = err instanceof Error ? err.message : String(err);
    return { isError: true, content: [{ type: "text", text: `Error: ${message}` }] };
}
export function createServer() {
    const server = new McpServer({ name: "citetrust-compliance-mcp", version: VERSION }, {
        instructions: "Local compliance helpers: answer security questions using only verbatim quotes from local policy files, check privacy policies against 12 DPDP criteria, list SOC 2 Security gaps, and get questionnaire templates. Results are general information, not legal advice. For full automation: " +
            CITETRUST_URL,
    });
    server.registerTool("answer_security_question", {
        title: "Answer a security question from policies",
        description: "Find the best answer to a security questionnaire question using ONLY exact quotes from local policy files (.md/.txt), with file and line citations. Uses deterministic BM25 keyword retrieval, no LLM, no network. Returns \"GAP: needs human input\" when the policies do not support an answer. Provide policy_path (file or folder) or policies (inline text).",
        inputSchema: {
            question: z.string().min(1).describe("The security questionnaire question."),
            policy_path: z.string().optional().describe("Path to a policy file (.md/.txt) or a folder of policy files, on the machine running this server."),
            policies: z
                .array(z.object({ name: z.string().describe("File name used in citations."), text: z.string().describe("Policy text.") }))
                .optional()
                .describe("Inline policy documents, used instead of or in addition to policy_path."),
            max_quotes: z.number().int().min(1).max(10).optional().describe("Maximum number of quotes to return (default 3)."),
        },
        annotations: READ_ONLY,
    }, async ({ question, policy_path, policies, max_quotes }) => {
        try {
            const docs = [];
            if (policy_path)
                docs.push(...loadPolicies(policy_path));
            for (const p of policies ?? [])
                docs.push({ name: p.name, text: p.text });
            if (!docs.length)
                throw new Error("Provide policy_path or policies.");
            return ok(answerQuestion(question, docs, { maxQuotes: max_quotes }));
        }
        catch (e) {
            return fail(e);
        }
    });
    server.registerTool("dpdp_readiness_check", {
        title: "DPDP readiness check",
        description: "Score a privacy policy against 12 criteria from India's DPDP Act 2023 and DPDP Rules 2025 (DPDP mention, itemised notice, consent withdrawal, grievance officer and timeline, rights, nominee, children, Consent Manager, Data Protection Board complaint, breach notification, retention/erasure, cross-border). Returns met/missing per criterion with section references. Not legal advice.",
        inputSchema: {
            policy_text: z.string().optional().describe("Full text of the privacy policy."),
            policy_path: z.string().optional().describe("Path to a privacy policy file (.md/.txt) or folder, used if policy_text is not given."),
        },
        annotations: READ_ONLY,
    }, async ({ policy_text, policy_path }) => {
        try {
            let text = policy_text ?? "";
            if (!text && policy_path)
                text = loadPolicies(policy_path).map((d) => d.text).join("\n\n");
            if (!text.trim())
                throw new Error("Provide policy_text or policy_path.");
            return ok(checkDpdp(text));
        }
        catch (e) {
            return fail(e);
        }
    });
    server.registerTool("soc2_gap_list", {
        title: "SOC 2 Security gap list",
        description: "Score yes/no answers for 20 SOC 2 Security (Trust Services Criteria CC-series) controls and return a prioritised gap list. Pass answers as an object keyed by control id (SEC-01 to SEC-20) or as an array in control order. Set list_controls=true to get the control ids and questions first. Not an audit or certification.",
        inputSchema: {
            answers: z
                .union([z.record(z.string(), z.union([z.boolean(), z.string(), z.null()])), z.array(z.union([z.boolean(), z.string(), z.null()]))])
                .optional()
                .describe('Answers: {"SEC-01": "yes", "SEC-02": "no", ...} or ["yes","no",...] in SEC-01..SEC-20 order. Values: yes, no, unsure (or true/false).'),
            list_controls: z.boolean().optional().describe("If true, return the 20 controls without scoring."),
        },
        annotations: READ_ONLY,
    }, async ({ answers, list_controls }) => {
        try {
            if (list_controls || answers === undefined) {
                return ok({ controls: SOC2_CONTROLS.map(({ id, ref, question, priority }) => ({ id, ref, question, priority })) });
            }
            return ok(soc2GapList(answers));
        }
        catch (e) {
            return fail(e);
        }
    });
    server.registerTool("security_questionnaire_templates", {
        title: "Security questionnaire templates",
        description: "Return standard security questionnaire question sets by category (original questions, not copied from SIG or CAIQ). Omit category to list categories, or pass \"all\" for every question.",
        inputSchema: {
            category: z.string().optional().describe("Category id, e.g. access_control, encryption, incident_response, data_protection_privacy, or \"all\". Omit to list categories."),
        },
        annotations: READ_ONLY,
    }, async ({ category }) => {
        try {
            if (!category)
                return ok({ categories: listTemplateCategories(), hint: 'Call again with a category id, or "all".' });
            return ok(getTemplates(category));
        }
        catch (e) {
            return fail(e);
        }
    });
    return server;
}
async function main() {
    const server = createServer();
    await server.connect(new StdioServerTransport());
}
const isEntry = process.argv[1] && /(?:^|[\\/])(index|citetrust-mcp)(\.js)?$/.test(process.argv[1]);
if (isEntry) {
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
