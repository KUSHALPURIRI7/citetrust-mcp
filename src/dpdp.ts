export interface DpdpCriterion {
  id: string;
  title: string;
  reference: string;
  fix: string;
  test: (text: string) => boolean;
}

export interface DpdpCriterionResult {
  id: string;
  title: string;
  reference: string;
  status: "met" | "missing";
  evidence: string | null;
  fix?: string;
}

export interface DpdpResult {
  score: number;
  maxScore: 12;
  percentage: number;
  band: string;
  criteria: DpdpCriterionResult[];
  missing: string[];
  disclaimer: string;
}

const has = (re: RegExp) => (t: string) => re.test(t);

/** Evidence snippet: the sentence containing the first match, trimmed. */
function evidenceFor(text: string, patterns: RegExp[]): string | null {
  const flat = text.replace(/\s+/g, " ");
  for (const re of patterns) {
    const m = re.exec(flat);
    if (m) {
      const start = Math.max(flat.lastIndexOf(". ", m.index) + 1, m.index - 160, 0);
      let end = flat.indexOf(". ", m.index + m[0].length);
      if (end === -1) end = flat.length;
      else end += 1;
      end = Math.min(end, m.index + m[0].length + 200);
      return flat.slice(start, end).trim();
    }
  }
  return null;
}

const PATTERNS: Record<string, RegExp[]> = {};

function c(id: string, title: string, reference: string, fix: string, patterns: RegExp[], extra?: (t: string) => boolean): DpdpCriterion {
  PATTERNS[id] = patterns;
  return {
    id,
    title,
    reference,
    fix,
    test: (t) => patterns.some((p) => p.test(t)) && (extra ? extra(t) : true),
  };
}

export const DPDP_CRITERIA: DpdpCriterion[] = [
  c("dpdp_mention", "Explicit reference to the DPDP Act 2023 or DPDP Rules 2025", "DPDP Act 2023 / DPDP Rules 2025",
    "State that you process personal data in accordance with the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.",
    [/digital personal data protection/i, /\bDPDP\b/, /data protection act,? 2023/i]),
  c("itemised_notice", "Itemised notice of the personal data collected and the purpose", "DPDP Act s.5; Rules r.3",
    "List each category of personal data collected and the specific purpose for each, in clear and plain language.",
    [/\bpurpose/i, /we (collect|use|process)/i, /(personal (data|information)|information) (that )?(we|you) (collect|provide)/i],
    (t) => /\bpurpose/i.test(t) && /(collect|process|personal (data|information))/i.test(t)),
  c("consent_withdrawal", "Clear way to withdraw consent", "DPDP Act s.6(4)-(6)",
    "Explain how a person can withdraw consent, with ease comparable to giving it, and the consequences of withdrawal.",
    [/withdraw(al)?\b[^.]{0,80}\bconsent/i, /consent[^.]{0,80}\bwithdraw/i, /opt[- ]out/i, /revoke[^.]{0,40}consent/i]),
  c("grievance_officer", "Grievance officer / DPO contact and response timeline", "DPDP Act s.8(10), s.13; Rules r.14",
    "Publish the contact details of a grievance officer or Data Protection Officer and the period within which grievances are answered.",
    [/grievance (officer|redressal|redress)/i, /data protection officer/i, /\bDPO\b/, /nodal officer/i],
    (t) => /(grievance|data protection officer|\bDPO\b|nodal officer)/i.test(t) && /(\b\d+\s*(\(\w+\)\s*)?(days|hours|weeks|months)|within|timeline|business days|working days)/i.test(t)),
  c("rights_access_correction_erasure", "Rights of access, correction and erasure", "DPDP Act ss.11-12",
    "Describe the rights to access a summary of personal data, to correction, completion, updating and erasure, and how to exercise them.",
    [/right to (access|correction|correct|erasure|erase)/i, /(access|correct|rectif|eras|delet)\w*[^.]{0,120}(personal (data|information))/i, /(personal (data|information))[^.]{0,120}(access|correct|rectif|eras|delet)/i, /data principal rights/i]),
  c("nominee", "Right to nominate another person", "DPDP Act s.14",
    "Explain that a person may nominate another individual to exercise their rights in the event of death or incapacity, and how to do so.",
    [/nomin(ate|ation|ee)/i]),
  c("children", "Children's data and verifiable parental consent", "DPDP Act s.9; Rules r.10",
    "State that verifiable parental consent is obtained before processing a child's data and that tracking, behavioural monitoring and targeted ads directed at children are not done.",
    [/parental consent/i, /consent of (the |their )?(parent|guardian)/i, /verifiable consent/i, /(children|child|minors?|under (the age of )?18)[^.]{0,160}(consent|parent|guardian)/i, /(parent|guardian)[^.]{0,120}(children|child|minors?)/i]),
  c("consent_manager", "Consent Manager", "DPDP Act s.6(7)-(9); Rules r.4",
    "Tell users they may give, manage, review or withdraw consent through a Consent Manager registered with the Data Protection Board.",
    [/consent manager/i]),
  c("dpb_complaint", "Right to complain to the Data Protection Board of India", "DPDP Act s.13(3)",
    "Tell users they may complain to the Data Protection Board of India after exhausting the grievance redressal mechanism.",
    [/data protection board/i, /\bDPBI\b/]),
  c("breach_notification", "Personal data breach notification commitment", "DPDP Act s.8(6); Rules r.7",
    "Commit to informing affected individuals and the Data Protection Board of a personal data breach, as required by Rule 7.",
    [/(data )?breach(es)?[^.]{0,200}(notif|inform|intim|report|communicat)/i, /(notif|inform|intim)[^.]{0,200}(data )?breach/i]),
  c("retention_erasure", "Retention period and erasure when the purpose is served", "DPDP Act s.8(7); Rules r.8",
    "State how long personal data is kept and that it is erased when consent is withdrawn or the purpose is no longer served.",
    [/retention/i, /retain(ed|s)?\b/i, /(delete|erase)d?[^.]{0,120}(no longer|purpose|withdraw)/i, /(as long as|period)[^.]{0,80}(necessary|required)/i]),
  c("cross_border", "Cross-border transfer disclosure", "DPDP Act s.16; Rules r.15",
    "Disclose whether personal data is transferred or stored outside India and the safeguards applied.",
    [/cross[- ]border/i, /(transfer|stored?|process)\w*[^.]{0,120}outside (of )?india/i, /outside (of )?india/i, /international(ly)? (data )?transfer/i, /other countries/i, /servers? (located |hosted )?in [A-Z][a-z]+/]),
];

export const DISCLAIMER =
  "Automated keyword-based check for general information only. Not legal advice. A 'met' result means the topic appears to be mentioned, not that the disclosure is legally sufficient.";

export function checkDpdp(text: string): DpdpResult {
  const criteria: DpdpCriterionResult[] = DPDP_CRITERIA.map((cr) => {
    const met = text.trim().length > 0 && cr.test(text);
    const r: DpdpCriterionResult = {
      id: cr.id,
      title: cr.title,
      reference: cr.reference,
      status: met ? "met" : "missing",
      evidence: met ? evidenceFor(text, PATTERNS[cr.id]) : null,
    };
    if (!met) r.fix = cr.fix;
    return r;
  });
  const score = criteria.filter((r) => r.status === "met").length;
  const percentage = Math.round((score / 12) * 1000) / 10;
  const band = score >= 10 ? "Strong disclosure" : score >= 6 ? "Partial disclosure" : "Major gaps";
  return {
    score,
    maxScore: 12,
    percentage,
    band,
    criteria,
    missing: criteria.filter((r) => r.status === "missing").map((r) => `${r.title} (${r.reference})`),
    disclaimer: DISCLAIMER,
  };
}

export function formatDpdpText(r: DpdpResult): string {
  const lines = [`DPDP readiness: ${r.score}/${r.maxScore} (${r.percentage}%) - ${r.band}`, ""];
  for (const c of r.criteria) {
    lines.push(`[${c.status === "met" ? "MET    " : "MISSING"}] ${c.title} - ${c.reference}`);
    if (c.status === "missing" && c.fix) lines.push(`          Fix: ${c.fix}`);
  }
  lines.push("", r.disclaimer);
  return lines.join("\n");
}
