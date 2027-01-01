#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { checkDpdp, formatDpdpText } from "./dpdp.js";
const HELP = `citetrust-dpdp - check a privacy policy against 12 DPDP Act 2023 / Rules 2025 criteria

Usage:
  citetrust-dpdp <privacy-policy.md|txt> [--json]
  cat privacy-policy.txt | citetrust-dpdp - [--json]

Options:
  --json       Print JSON instead of text
  -h, --help   Show this help
  -v, --version  Show version

Runs fully locally. Not legal advice.
For full automation try CiteTrust: https://citetrust-app.cloud.run
`;
export function runCli(argv, stdinText) {
    if (argv.includes("-h") || argv.includes("--help") || argv.length === 0)
        return { code: argv.length === 0 ? 1 : 0, out: HELP, err: "" };
    if (argv.includes("-v") || argv.includes("--version"))
        return { code: 0, out: "0.1.0\n", err: "" };
    const json = argv.includes("--json");
    const file = argv.find((a) => !a.startsWith("-") || a === "-");
    if (!file)
        return { code: 1, out: "", err: "Error: no input file given.\n" + HELP };
    let text;
    try {
        text = file === "-" ? (stdinText ?? readFileSync(0, "utf8")) : readFileSync(file, "utf8");
    }
    catch (e) {
        return { code: 1, out: "", err: `Error: cannot read ${file}: ${e instanceof Error ? e.message : String(e)}\n` };
    }
    const result = checkDpdp(text);
    return { code: 0, out: (json ? JSON.stringify(result, null, 2) : formatDpdpText(result)) + "\n", err: "" };
}
const isEntry = process.argv[1] && /(?:^|[\\/])(cli|citetrust-dpdp)(\.js)?$/.test(process.argv[1]);
if (isEntry) {
    const r = runCli(process.argv.slice(2));
    if (r.out)
        process.stdout.write(r.out);
    if (r.err)
        process.stderr.write(r.err);
    process.exit(r.code);
}
