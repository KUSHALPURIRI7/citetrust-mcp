# CiteTrust Compliance MCP Server

> CiteTrust is a B2B app that drafts security-questionnaire answers from a company's own policies, with a citation behind every answer, and offers a public trust page. https://citetrust-app.cloud.run

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/KUSHALPURIRI7/citetrust-mcp)](https://github.com/KUSHALPURIRI7/citetrust-mcp/releases)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-kushalpuriri7-citetrust-mcp-8ecd04c3/badge.svg)](https://www.tensorblock.co/mcp/servers/github-kushalpuriri7-citetrust-mcp-8ecd04c3)


A local [Model Context Protocol](https://modelcontextprotocol.io) server that gives AI assistants (Claude Desktop, Cursor, VS Code, ChatGPT and other MCP clients) compliance tools in the style of [CiteTrust](https://citetrust-app.cloud.run):

- **Cited answers to security questions.** Answers are built only from exact quotes of your own policy files, with file and line citations, or `GAP: needs human input` when the policies do not support an answer.
- **DPDP readiness check.** Scores a privacy policy against 12 criteria from India's Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.
- **SOC 2 gap list.** Turns yes/no answers for 20 SOC 2 Security (CC-series) controls into a score and a prioritised gap list.
- **Security questionnaire templates.** Standard question sets by category, written for this project.

Everything runs on your machine over stdio. No CiteTrust account, API key or network access is needed, and no LLM is used: retrieval is deterministic BM25 keyword matching, so the same input always gives the same output.

> **For full automation try CiteTrust: https://citetrust-app.cloud.run**
> CiteTrust drafts complete security-questionnaire answers from your company's own policies, flags gaps, and lets you publish a Trust Center.

## Tools

| Tool | What it does | Main inputs |
| --- | --- | --- |
| `answer_security_question` | Best answer made only of exact policy quotes, with `file:line` citations, or `GAP: needs human input` | `question`, `policy_path` (a .md/.txt file or a folder, searched recursively) or `policies` (inline `{name, text}`), optional `max_quotes` |
| `dpdp_readiness_check` | Score out of 12, met/missing per criterion with section references, evidence snippet and a suggested fix | `policy_text` or `policy_path` |
| `soc2_gap_list` | Score out of 100 and gaps ordered by priority (Fix first, Important, Strengthen). Call with `list_controls: true` to see the 20 control ids | `answers` (object keyed by `SEC-01`..`SEC-20`, or an array in that order; values `yes`, `no`, `unsure`), `list_controls` |
| `security_questionnaire_templates` | Question sets for 13 categories (access control, encryption, incident response, data protection and privacy including DPDP, and more). Omit `category` to list categories, or pass `all` | `category` |

### DPDP criteria

| # | Criterion | Reference |
| --- | --- | --- |
| 1 | Explicit reference to the DPDP Act 2023 or DPDP Rules 2025 | DPDP Act 2023 / DPDP Rules 2025 |
| 2 | Itemised notice of the personal data collected and the purpose | DPDP Act s.5; Rules r.3 |
| 3 | Clear way to withdraw consent | DPDP Act s.6(4)-(6) |
| 4 | Grievance officer / DPO contact and response timeline | DPDP Act s.8(10), s.13; Rules r.14 |
| 5 | Rights of access, correction and erasure | DPDP Act ss.11-12 |
| 6 | Right to nominate another person | DPDP Act s.14 |
| 7 | Children's data and verifiable parental consent | DPDP Act s.9; Rules r.10 |
| 8 | Consent Manager | DPDP Act s.6(7)-(9); Rules r.4 |
| 9 | Right to complain to the Data Protection Board of India | DPDP Act s.13(3) |
| 10 | Personal data breach notification commitment | DPDP Act s.8(6); Rules r.7 |
| 11 | Retention period and erasure when the purpose is served | DPDP Act s.8(7); Rules r.8 |
| 12 | Cross-border transfer disclosure | DPDP Act s.16; Rules r.15 |

## Installation

Requires Node.js 20 or newer. The package is not on npm yet, so install it straight from GitHub (npm builds it automatically):

```bash
npx -y github:KUSHALPURIRI7/citetrust-mcp
```

Or clone and build:

```bash
git clone https://github.com/KUSHALPURIRI7/citetrust-mcp.git
cd citetrust-mcp
npm install
npm run build
node dist/index.js
```

### Claude Desktop

Add to `claude_desktop_config.json` (macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`, Windows: `%APPDATA%\Claude\claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "citetrust-compliance": {
      "command": "npx",
      "args": ["-y", "github:KUSHALPURIRI7/citetrust-mcp"]
    }
  }
}
```

### Cursor

Add to `~/.cursor/mcp.json` (global) or `.cursor/mcp.json` (project):

```json
{
  "mcpServers": {
    "citetrust-compliance": {
      "command": "npx",
      "args": ["-y", "github:KUSHALPURIRI7/citetrust-mcp"]
    }
  }
}
```

### VS Code (GitHub Copilot agent mode)

Add to `.vscode/mcp.json` in your workspace, or run **MCP: Open User Configuration**:

```json
{
  "servers": {
    "citetrust-compliance": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "github:KUSHALPURIRI7/citetrust-mcp"]
    }
  }
}
```

### Other MCP clients

Any client that supports local stdio servers can run `npx -y github:KUSHALPURIRI7/citetrust-mcp`. ChatGPT supports MCP through apps/connectors in developer mode, which expect a remote server; run this server behind a stdio-to-HTTP bridge if you want to connect it there.

If you cloned the repo instead, use `"command": "node", "args": ["/absolute/path/to/citetrust-mcp/dist/index.js"]`.

## Example prompts

- "Using the policies in ./policies, answer: Is customer data encrypted at rest?"
- "Check examples/privacy-policy-sample.md against the DPDP Act and list what is missing."
- "List the SOC 2 controls, then score these answers and show the gaps in priority order."
- "Give me the incident response questions from the security questionnaire templates."

## Example outputs

These outputs come from the sample files in [`examples/`](examples).

`answer_security_question` with question "How often are access rights reviewed?" and `policy_path` `examples/policies`:

```json
{
  "status": "answered",
  "answer": "\"Access rights are reviewed every quarter by the security owner.\" (access-control-policy.md:11)",
  "citations": [
    {
      "file": "access-control-policy.md",
      "line": 11,
      "endLine": 11,
      "quote": "Access rights are reviewed every quarter by the security owner.",
      "score": 5.787
    }
  ]
}
```

`answer_security_question` with question "Do you carry cyber insurance?":

```json
{
  "status": "gap",
  "answer": "GAP: needs human input",
  "note": "No policy passage matches the question."
}
```

`dpdp_readiness_check` on `examples/privacy-policy-sample.md` (shortened):

```json
{
  "score": 6,
  "maxScore": 12,
  "band": "Partial disclosure",
  "criteria": [
    { "id": "dpdp_mention", "reference": "DPDP Act 2023 / DPDP Rules 2025", "status": "missing" },
    { "id": "itemised_notice", "reference": "DPDP Act s.5; Rules r.3", "status": "met" },
    { "id": "consent_withdrawal", "reference": "DPDP Act s.6(4)-(6)", "status": "met" },
    { "id": "grievance_officer", "reference": "DPDP Act s.8(10), s.13; Rules r.14", "status": "met" },
    { "id": "rights_access_correction_erasure", "reference": "DPDP Act ss.11-12", "status": "met" },
    { "id": "nominee", "reference": "DPDP Act s.14", "status": "missing" },
    { "id": "children", "reference": "DPDP Act s.9; Rules r.10", "status": "missing" },
    { "id": "consent_manager", "reference": "DPDP Act s.6(7)-(9); Rules r.4", "status": "missing" },
    { "id": "dpb_complaint", "reference": "DPDP Act s.13(3)", "status": "missing" },
    { "id": "breach_notification", "reference": "DPDP Act s.8(6); Rules r.7", "status": "missing" },
    { "id": "retention_erasure", "reference": "DPDP Act s.8(7); Rules r.8", "status": "met" },
    { "id": "cross_border", "reference": "DPDP Act s.16; Rules r.15", "status": "met" }
  ]
}
```

`soc2_gap_list` with all controls answered "yes" except SEC-02, SEC-07 and SEC-16 ("no"):

```json
{
  "score": 85,
  "band": "Strong foundation",
  "gaps": [
    { "id": "SEC-07", "ref": "CC6.1", "answer": "no", "priorityLabel": "Fix first", "fix": "Enforce MFA on email, cloud, source control and admin accounts." },
    { "id": "SEC-16", "ref": "CC7.3-CC7.5", "answer": "no", "priorityLabel": "Fix first", "fix": "Write an incident response plan with roles and contacts, run a tabletop exercise, and record lessons learned." },
    { "id": "SEC-02", "ref": "CC1.3, CC1.4", "answer": "no", "priorityLabel": "Important", "fix": "Name a security owner and document who is responsible for access, incidents and vendor reviews." }
  ]
}
```

## Command-line DPDP check

The package also installs `citetrust-dpdp`, which runs the DPDP check on a file:

```bash
npx -y -p github:KUSHALPURIRI7/citetrust-mcp citetrust-dpdp examples/privacy-policy-sample.md
npx -y -p github:KUSHALPURIRI7/citetrust-mcp citetrust-dpdp privacy-policy.txt --json
cat privacy-policy.txt | node dist/cli.js -
```

```text
DPDP readiness: 6/12 (50%) - Partial disclosure

[MISSING] Explicit reference to the DPDP Act 2023 or DPDP Rules 2025 - DPDP Act 2023 / DPDP Rules 2025
          Fix: State that you process personal data in accordance with the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.
...
```

## How the cited answers work

1. Policy files (.md and .txt) are split into passages: sentences, list items and table rows. Each passage keeps its exact text and line numbers.
2. Passages are ranked against the question with Okapi BM25, plus a small set of compliance synonyms (for example MFA / two-factor, vendor / subprocessor).
3. The best passages are returned only if they match enough of the question's terms. Otherwise the result is `GAP: needs human input`.
4. Every returned quote is a verbatim substring of the source file, and tests check this.

Keyword retrieval can miss paraphrases and cannot judge whether a policy statement fully answers a question. Always review answers before sending them to a customer.

## Development

```bash
npm install
npm run build
npm test
```

## Registry metadata

[`server.json`](server.json) follows the official MCP Registry schema (`2025-12-11`). See [PUBLISHING.md](PUBLISHING.md) for npm and registry publishing steps.

## Glama listing

See the [CiteTrust Compliance MCP Server on Glama](https://glama.ai/mcp/servers/KUSHALPURIRI7/citetrust-mcp) to browse the server's tools and check its quality score.

## Disclaimer

This project provides general information only. It is **not legal advice**, not an audit, and not a SOC 2 attestation or certification. The DPDP and SOC 2 checks are keyword-based or self-reported aids and do not determine legal compliance. Consult a qualified professional for advice about your situation. SOC 2 is a trademark of the AICPA. The questionnaire templates are original and are not official SIG or CAIQ content; SIG is a trademark of Shared Assessments and CAIQ is published by the Cloud Security Alliance.

## License

[MIT](LICENSE) (c) 2027 Kushal Puri. Built by the maker of [CiteTrust](https://citetrust-app.cloud.run).
