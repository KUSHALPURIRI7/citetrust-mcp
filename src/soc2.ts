export interface Soc2Control {
  id: string;
  ref: string;
  question: string;
  /** 1 = foundational (fix first), 2 = important, 3 = strengthen. */
  priority: 1 | 2 | 3;
  fix: string;
}

export const SOC2_CONTROLS: Soc2Control[] = [
  { id: "SEC-01", ref: "CC1.1, CC5.3", priority: 1, question: "Do you have written information security policies approved by leadership and reviewed at least yearly?", fix: "Write an information security policy, have leadership approve it, and record the approval date." },
  { id: "SEC-02", ref: "CC1.3, CC1.4", priority: 2, question: "Is a named person responsible for security, and are staff security responsibilities written down?", fix: "Name a security owner and document who is responsible for access, incidents and vendor reviews." },
  { id: "SEC-03", ref: "CC1.4", priority: 2, question: "Are background or reference checks performed for new staff and contractors where permitted by law?", fix: "Add background or reference checks to hiring for roles with access to customer data, where the law allows." },
  { id: "SEC-04", ref: "CC1.4, CC2.2", priority: 2, question: "Do team members receive security awareness training when they join and at least yearly after that?", fix: "Run security awareness training for everyone, repeat it yearly, and keep attendance records." },
  { id: "SEC-05", ref: "CC2.1, CC6.1", priority: 2, question: "Do you keep an inventory of systems, cloud services and devices that store or access customer data?", fix: "Create an asset inventory with an owner for each system and update it when tools change." },
  { id: "SEC-06", ref: "CC3.1-CC3.4", priority: 2, question: "Have you completed a documented security risk assessment in the last 12 months?", fix: "List risks to customer data, rate them, assign owners and treatments, and review yearly." },
  { id: "SEC-07", ref: "CC6.1", priority: 1, question: "Is multi-factor authentication required for email, cloud consoles, code repositories and admin accounts?", fix: "Enforce MFA on email, cloud, source control and admin accounts." },
  { id: "SEC-08", ref: "CC6.2, CC6.3", priority: 1, question: "Is access to production systems least-privilege, approved before it is granted, and removed promptly when someone leaves?", fix: "Keep access request and approval records, grant least privilege, and add access removal to offboarding." },
  { id: "SEC-09", ref: "CC6.2, CC6.3", priority: 2, question: "Do you review who has access to critical systems at least every quarter?", fix: "Run quarterly access reviews and keep evidence of reviews and removals." },
  { id: "SEC-10", ref: "CC6.1, CC6.7", priority: 1, question: "Is customer data encrypted in transit (TLS) and at rest?", fix: "Enforce HTTPS/TLS everywhere and enable encryption at rest for databases, storage and backups." },
  { id: "SEC-11", ref: "CC6.6", priority: 2, question: "Are production networks and services protected by firewalls, security groups or equivalent boundary controls?", fix: "Restrict inbound traffic to required ports, keep databases off the public internet, and review firewall rules." },
  { id: "SEC-12", ref: "CC6.8", priority: 2, question: "Are laptops and devices that access company systems encrypted, password-protected and kept up to date?", fix: "Require disk encryption, screen locks and automatic updates, and check compliance regularly." },
  { id: "SEC-13", ref: "CC6.8", priority: 2, question: "Is anti-malware or endpoint protection installed on employee devices and servers where applicable?", fix: "Deploy endpoint protection and confirm it is active and updating on all devices." },
  { id: "SEC-14", ref: "CC7.1, CC7.2", priority: 2, question: "Do you scan for vulnerabilities and apply security patches on a defined schedule?", fix: "Turn on dependency and vulnerability scanning and set fix timelines by severity." },
  { id: "SEC-15", ref: "CC7.2, CC4.1", priority: 2, question: "Are security logs for logins and admin actions collected, protected from tampering, and reviewed?", fix: "Centralise authentication and admin logs, restrict changes, and review alerts on a schedule." },
  { id: "SEC-16", ref: "CC7.3-CC7.5", priority: 1, question: "Do you have a written incident response plan, and have you tested it?", fix: "Write an incident response plan with roles and contacts, run a tabletop exercise, and record lessons learned." },
  { id: "SEC-17", ref: "CC8.1", priority: 2, question: "Are code and infrastructure changes reviewed, tested and approved before reaching production?", fix: "Require pull request review and passing tests before merge, and protect production branches." },
  { id: "SEC-18", ref: "CC8.1", priority: 3, question: "Are development, testing and production environments separated?", fix: "Keep production separate from development and test, and avoid using real customer data in test environments." },
  { id: "SEC-19", ref: "CC9.2", priority: 2, question: "Do you review the security of vendors that store or process customer data?", fix: "List critical vendors, collect their SOC 2 report or security answers, and review them yearly." },
  { id: "SEC-20", ref: "CC4.1, CC4.2", priority: 3, question: "Do you periodically evaluate whether your security controls operate as intended and track issues to closure?", fix: "Schedule internal control reviews, record deficiencies, and track remediation to closure." },
];

export type Soc2Answer = boolean | "yes" | "no" | "unsure" | "partial" | null | undefined;

export interface Soc2Result {
  score: number;
  answered: number;
  total: number;
  yes: number;
  band: string;
  gaps: { id: string; ref: string; question: string; answer: string; priority: number; priorityLabel: string; fix: string }[];
  unanswered: string[];
  controls: { id: string; ref: string; question: string }[];
  disclaimer: string;
}

function normalise(a: Soc2Answer): "yes" | "no" | "unsure" | "unanswered" {
  if (a === true) return "yes";
  if (a === false) return "no";
  if (a === null || a === undefined) return "unanswered";
  const s = String(a).trim().toLowerCase();
  if (["yes", "y", "true", "1"].includes(s)) return "yes";
  if (["no", "n", "false", "0"].includes(s)) return "no";
  if (["unsure", "partial", "unknown", "not sure"].includes(s)) return "unsure";
  throw new Error(`Invalid answer "${a}". Use yes, no or unsure.`);
}

const PRIORITY_LABEL = { 1: "Fix first", 2: "Important", 3: "Strengthen" } as const;

/**
 * answers: object keyed by control id (SEC-01 ... SEC-20), or an array of 20 answers in control order.
 */
export function soc2GapList(answers: Record<string, Soc2Answer> | Soc2Answer[]): Soc2Result {
  const get = (c: Soc2Control, i: number): Soc2Answer => {
    if (Array.isArray(answers)) return answers[i];
    const key = Object.keys(answers).find((k) => k.toLowerCase().replace(/[^a-z0-9]/g, "") === c.id.toLowerCase().replace(/[^a-z0-9]/g, ""));
    return key ? answers[key] : undefined;
  };
  if (Array.isArray(answers) && answers.length > SOC2_CONTROLS.length) {
    throw new Error(`Too many answers: expected at most ${SOC2_CONTROLS.length}.`);
  }
  if (!Array.isArray(answers)) {
    const ids = new Set(SOC2_CONTROLS.map((c) => c.id.toLowerCase().replace(/[^a-z0-9]/g, "")));
    const unknown = Object.keys(answers).filter((k) => !ids.has(k.toLowerCase().replace(/[^a-z0-9]/g, "")));
    if (unknown.length) throw new Error(`Unknown control id(s): ${unknown.join(", ")}. Valid ids: SEC-01 to SEC-20.`);
  }
  let yes = 0;
  let answered = 0;
  const gaps: Soc2Result["gaps"] = [];
  const unanswered: string[] = [];
  SOC2_CONTROLS.forEach((c, i) => {
    const a = normalise(get(c, i));
    if (a === "unanswered") unanswered.push(c.id);
    else answered++;
    if (a === "yes") yes++;
    else
      gaps.push({
        id: c.id,
        ref: c.ref,
        question: c.question,
        answer: a,
        priority: c.priority,
        priorityLabel: PRIORITY_LABEL[c.priority],
        fix: c.fix,
      });
  });
  gaps.sort((x, y) => x.priority - y.priority || x.id.localeCompare(y.id));
  const score = Math.round((yes / SOC2_CONTROLS.length) * 100);
  const band = score >= 85 ? "Strong foundation" : score >= 60 ? "Partly ready" : score >= 35 ? "Early stage" : "Getting started";
  return {
    score,
    answered,
    total: SOC2_CONTROLS.length,
    yes,
    band,
    gaps,
    unanswered,
    controls: SOC2_CONTROLS.map(({ id, ref, question }) => ({ id, ref, question })),
    disclaimer:
      "Self-assessment for preparation only. Not an audit, attestation or certification, and not legal advice. SOC 2 reports are issued by licensed CPA firms.",
  };
}
