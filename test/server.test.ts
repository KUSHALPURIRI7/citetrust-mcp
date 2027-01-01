import { describe, it, expect, beforeAll } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { loadPolicies } from "../src/policies.js";
import { answerQuestion, splitPassages, GAP } from "../src/answer.js";
import { checkDpdp, DPDP_CRITERIA } from "../src/dpdp.js";
import { soc2GapList, SOC2_CONTROLS } from "../src/soc2.js";
import { getTemplates, listTemplateCategories, TEMPLATE_CATEGORIES } from "../src/templates.js";
import { runCli } from "../src/cli.js";

const root = resolve(__dirname, "..");
const policiesDir = join(root, "examples", "policies");

describe("policy loading", () => {
  it("loads .md and .txt files from a folder", () => {
    const docs = loadPolicies(policiesDir);
    expect(docs.map((d) => d.name)).toEqual(["access-control-policy.md", "incident-response-policy.txt"]);
  });
  it("loads a single file", () => {
    expect(loadPolicies(join(policiesDir, "access-control-policy.md"))).toHaveLength(1);
  });
  it("rejects missing paths and unsupported types", () => {
    expect(() => loadPolicies(join(root, "does-not-exist"))).toThrow(/not found/);
    const dir = mkdtempSync(join(tmpdir(), "ctm-"));
    writeFileSync(join(dir, "a.pdf"), "x");
    expect(() => loadPolicies(join(dir, "a.pdf"))).toThrow(/Unsupported/);
  });
});

describe("answer_security_question", () => {
  const docs = loadPolicies(policiesDir);

  it("returns exact quotes with file and line citations", () => {
    const r = answerQuestion("Do you enforce multi-factor authentication?", docs);
    expect(r.status).toBe("answered");
    expect(r.citations[0].file).toBe("access-control-policy.md");
    expect(r.citations[0].line).toBe(5);
    expect(r.citations[0].quote).toContain("multi-factor authentication (MFA)");
  });

  it("every quote is a verbatim substring of its source file, on the cited line", () => {
    const questions = [
      "Is customer data encrypted at rest?",
      "How often are access rights reviewed?",
      "Where are backups stored?",
      "Do you have an incident response plan?",
      "What happens to access when an employee leaves?",
      "How quickly must incidents be reported?",
    ];
    for (const q of questions) {
      const r = answerQuestion(q, docs);
      expect(r.status, q).toBe("answered");
      for (const c of r.citations) {
        const doc = docs.find((d) => d.name === c.file)!;
        expect(doc.text.includes(c.quote), c.quote).toBe(true);
        const lines = doc.text.split(/\r?\n/);
        const cited = lines.slice(c.line - 1, c.endLine).join("\n");
        expect(cited.includes(c.quote), `${c.file}:${c.line}`).toBe(true);
      }
    }
  });

  it("does not split sentences at decimal numbers such as TLS 1.2", () => {
    const doc = docs.find((d) => d.name === "access-control-policy.md")!;
    const p = splitPassages(doc).find((x) => x.text.includes("TLS"));
    expect(p?.text).toBe("Customer data is encrypted in transit using TLS 1.2 or higher and encrypted at rest using AES-256.");
  });

  it("returns GAP when the policies do not support an answer", () => {
    for (const q of ["Do you carry cyber insurance?", "Are you ISO 27001 certified?", "Do you use quantum key distribution?"]) {
      const r = answerQuestion(q, docs);
      expect(r.status, q).toBe("gap");
      expect(r.answer).toBe(GAP);
      expect(r.citations).toHaveLength(0);
    }
  });

  it("is deterministic", () => {
    const a = answerQuestion("Where are backups stored?", docs);
    const b = answerQuestion("Where are backups stored?", docs);
    expect(a).toEqual(b);
  });

  it("handles multi-line paragraphs and keeps line citations", () => {
    const dir = mkdtempSync(join(tmpdir(), "ctm-"));
    mkdirSync(join(dir, "sub"));
    writeFileSync(
      join(dir, "sub", "logging.md"),
      "# Logging\n\nSecurity logs for logins and admin actions are collected\nin a central system and kept for 365 days.\nThey cannot be modified by administrators.\n",
    );
    const d = loadPolicies(dir);
    expect(d[0].name).toBe("sub/logging.md");
    const r = answerQuestion("How long are security logs kept?", d);
    expect(r.status).toBe("answered");
    expect(r.citations[0].line).toBe(3);
    expect(r.citations[0].endLine).toBe(4);
    expect(d[0].text.includes(r.citations[0].quote)).toBe(true);
  });
});

describe("dpdp_readiness_check", () => {
  it("has exactly 12 criteria with references", () => {
    expect(DPDP_CRITERIA).toHaveLength(12);
    for (const c of DPDP_CRITERIA) expect(c.reference).toMatch(/DPDP/);
  });

  it("scores the sample privacy policy", () => {
    const r = checkDpdp(readFileSync(join(root, "examples", "privacy-policy-sample.md"), "utf8"));
    const status = Object.fromEntries(r.criteria.map((c) => [c.id, c.status]));
    expect(status.itemised_notice).toBe("met");
    expect(status.consent_withdrawal).toBe("met");
    expect(status.grievance_officer).toBe("met");
    expect(status.rights_access_correction_erasure).toBe("met");
    expect(status.retention_erasure).toBe("met");
    expect(status.cross_border).toBe("met");
    expect(status.dpdp_mention).toBe("missing");
    expect(status.consent_manager).toBe("missing");
    expect(status.dpb_complaint).toBe("missing");
    expect(r.score).toBe(6);
  });

  it("scores a comprehensive policy 12/12", () => {
    const full = `This policy explains how we comply with the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.
We collect your name, email and phone number for the purpose of providing the service.
You can withdraw your consent at any time.
Contact our Grievance Officer at privacy@example.com; grievances are resolved within 30 days.
You have the right to access, correction and erasure of your personal data.
You may nominate another individual to exercise your rights in case of death or incapacity.
We obtain verifiable parental consent before processing personal data of children.
You may manage your consent through a Consent Manager registered with the Board.
If unsatisfied, you may complain to the Data Protection Board of India.
In case of a personal data breach we will notify affected users and the Board.
We retain data only as long as necessary and erase it afterwards.
Some data may be stored outside India by our processors.`;
    const r = checkDpdp(full);
    expect(r.missing).toEqual([]);
    expect(r.score).toBe(12);
  });

  it("scores empty text 0/12 and marks everything missing", () => {
    const r = checkDpdp("");
    expect(r.score).toBe(0);
    expect(r.criteria.every((c) => c.status === "missing" && c.fix)).toBe(true);
  });

  it("includes the not-legal-advice disclaimer", () => {
    expect(checkDpdp("x").disclaimer).toMatch(/Not legal advice/);
  });
});

describe("soc2_gap_list", () => {
  it("has 20 CC-series controls with unique ids", () => {
    expect(SOC2_CONTROLS).toHaveLength(20);
    expect(new Set(SOC2_CONTROLS.map((c) => c.id)).size).toBe(20);
    for (const c of SOC2_CONTROLS) expect(c.ref).toMatch(/^CC\d/);
  });

  it("scores all yes as 100 with no gaps", () => {
    const r = soc2GapList(Object.fromEntries(SOC2_CONTROLS.map((c) => [c.id, "yes"])));
    expect(r.score).toBe(100);
    expect(r.gaps).toHaveLength(0);
  });

  it("prioritises foundational gaps first and treats unanswered as gaps", () => {
    const answers: Record<string, string> = Object.fromEntries(SOC2_CONTROLS.map((c) => [c.id, "yes"]));
    answers["SEC-20"] = "no";
    answers["SEC-07"] = "no";
    delete answers["SEC-02"];
    const r = soc2GapList(answers);
    expect(r.gaps.map((g) => g.id)).toEqual(["SEC-07", "SEC-02", "SEC-20"]);
    expect(r.unanswered).toEqual(["SEC-02"]);
    expect(r.score).toBe(85);
  });

  it("accepts arrays, booleans and unsure", () => {
    const arr = SOC2_CONTROLS.map((_, i) => (i % 2 === 0 ? true : "unsure"));
    const r = soc2GapList(arr);
    expect(r.yes).toBe(10);
    expect(r.score).toBe(50);
    expect(r.gaps.every((g) => g.answer === "unsure")).toBe(true);
  });

  it("rejects unknown ids and invalid values", () => {
    expect(() => soc2GapList({ "SEC-99": "yes" })).toThrow(/Unknown control/);
    expect(() => soc2GapList({ "SEC-01": "maybe" })).toThrow(/Invalid answer/);
  });
});

describe("security_questionnaire_templates", () => {
  it("lists categories", () => {
    const cats = listTemplateCategories();
    expect(cats.length).toBeGreaterThanOrEqual(10);
    expect(cats.map((c) => c.id)).toContain("data_protection_privacy");
  });
  it("returns one category or all", () => {
    expect(getTemplates("encryption").categories[0].questions.length).toBe(5);
    expect(getTemplates("Access Control").categories[0].id).toBe("access_control");
    const all = getTemplates("all");
    expect(all.categories).toHaveLength(TEMPLATE_CATEGORIES.length);
    expect(all.totalQuestions).toBeGreaterThan(50);
  });
  it("rejects unknown categories", () => {
    expect(() => getTemplates("nope")).toThrow(/Unknown category/);
  });
});

describe("CLI", () => {
  it("runs the DPDP check on a file", () => {
    const r = runCli([join(root, "examples", "privacy-policy-sample.md")]);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/DPDP readiness: 6\/12/);
  });
  it("prints JSON with --json", () => {
    const r = runCli([join(root, "examples", "privacy-policy-sample.md"), "--json"]);
    expect(JSON.parse(r.out).score).toBe(6);
  });
  it("reads stdin with -", () => {
    const r = runCli(["-", "--json"], "We comply with the DPDP Act.");
    expect(JSON.parse(r.out).criteria[0].status).toBe("met");
  });
  it("fails on a missing file", () => {
    const r = runCli(["/no/such/file.md"]);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/cannot read/);
  });
});

describe("MCP server over stdio", () => {
  let client: Client;
  beforeAll(async () => {
    execFileSync("npx", ["tsc", "-p", "tsconfig.json"], { cwd: root });
    const transport = new StdioClientTransport({ command: process.execPath, args: [join(root, "dist", "index.js")], cwd: root });
    client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(transport);
    return async () => {
      await client.close();
    };
  });

  const parse = (r: unknown) => JSON.parse(((r as { content: { text: string }[] }).content[0]).text);

  it("exposes the four tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      ["answer_security_question", "dpdp_readiness_check", "security_questionnaire_templates", "soc2_gap_list"].sort(),
    );
  });

  it("answers a security question with citations", async () => {
    const r = parse(await client.callTool({ name: "answer_security_question", arguments: { question: "Is customer data encrypted at rest?", policy_path: "examples/policies" } }));
    expect(r.status).toBe("answered");
    expect(r.citations[0].file).toBe("access-control-policy.md");
  });

  it("returns GAP through the tool", async () => {
    const r = parse(await client.callTool({ name: "answer_security_question", arguments: { question: "Do you have cyber insurance?", policies: [{ name: "p.md", text: "We use MFA for all staff." }] } }));
    expect(r.answer).toBe(GAP);
  });

  it("runs the DPDP check", async () => {
    const r = parse(await client.callTool({ name: "dpdp_readiness_check", arguments: { policy_path: "examples/privacy-policy-sample.md" } }));
    expect(r.maxScore).toBe(12);
    expect(r.criteria).toHaveLength(12);
  });

  it("runs the SOC 2 gap list and lists controls", async () => {
    const list = parse(await client.callTool({ name: "soc2_gap_list", arguments: { list_controls: true } }));
    expect(list.controls).toHaveLength(20);
    const r = parse(await client.callTool({ name: "soc2_gap_list", arguments: { answers: { "SEC-01": "yes" } } }));
    expect(r.yes).toBe(1);
  });

  it("returns templates and reports errors", async () => {
    const r = parse(await client.callTool({ name: "security_questionnaire_templates", arguments: { category: "encryption" } }));
    expect(r.totalQuestions).toBe(5);
    const bad = (await client.callTool({ name: "security_questionnaire_templates", arguments: { category: "nope" } })) as { isError?: boolean };
    expect(bad.isError).toBe(true);
  });
});
