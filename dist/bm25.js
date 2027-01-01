const STOPWORDS = new Set(("a an the and or but if of to in on at by for with from as is are was were be been being do does did " +
    "have has had can could should would will shall may might must this that these those it its they them their " +
    "you your we our i me my he she his her not no yes any all each such than then there here what which who whom " +
    "whose how when where why please describe provide explain state list detail details about into over under " +
    "does organization's organisation company").split(/\s+/));
/** Lowercase, split on non-alphanumerics, drop stopwords, and apply light stemming. */
export function tokenize(text) {
    return text
        .toLowerCase()
        .replace(/[’']/g, "")
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length > 1 && !STOPWORDS.has(t))
        .map(stem);
}
export function stem(t) {
    if (t.length > 5 && t.endsWith("ies"))
        return t.slice(0, -3) + "y";
    if (t.length > 5 && t.endsWith("ing"))
        return t.slice(0, -3);
    if (t.length > 4 && t.endsWith("ed"))
        return t.slice(0, -2);
    if (t.length > 4 && t.endsWith("es") && !t.endsWith("ses"))
        return t.slice(0, -2);
    if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss"))
        return t.slice(0, -1);
    return t;
}
/** Small domain synonym groups so questions and policies can use different wording. */
const SYNONYM_GROUPS = [
    ["mfa", "2fa", "multifactor", "twofactor", "two-factor", "multi-factor"],
    ["encrypt", "encryption", "encrypted", "cryptographic", "aes", "tls"],
    ["backup", "backups", "restore", "restoration"],
    ["vendor", "supplier", "thirdparty", "subprocessor", "subprocessors", "third-party"],
    ["incident", "breach", "securityevent"],
    ["delete", "deletion", "erase", "erasure", "destroy", "destruction"],
    ["staff", "employee", "employees", "personnel", "workforce", "team"],
    ["log", "logs", "logging", "audit", "auditing"],
    ["pentest", "penetration", "pentesting"],
    ["password", "passwords", "passphrase", "credential", "credentials"],
    ["train", "training", "awareness"],
    ["customer", "client", "tenant"],
    ["retain", "retention", "retained"],
    ["sso", "singlesignon", "single-sign-on"],
    ["vulnerability", "vulnerabilities", "patch", "patches", "patching"],
    ["access", "permission", "permissions", "privilege", "privileges", "authorisation", "authorization"],
];
const SYN = (() => {
    const m = new Map();
    for (const g of SYNONYM_GROUPS) {
        const stemmed = [...new Set(g.map((w) => stem(w.replace(/-/g, ""))))];
        for (const w of stemmed)
            m.set(w, stemmed.filter((x) => x !== w));
    }
    return m;
})();
/** Okapi BM25 over an in-memory corpus. Deterministic: no randomness, no network. */
export class BM25 {
    k1;
    b;
    docs;
    df = new Map();
    avgdl;
    constructor(docs, k1 = 1.2, b = 0.75) {
        this.k1 = k1;
        this.b = b;
        this.docs = docs.map(tokenize);
        for (const d of this.docs)
            for (const t of new Set(d))
                this.df.set(t, (this.df.get(t) ?? 0) + 1);
        this.avgdl = this.docs.reduce((s, d) => s + d.length, 0) / Math.max(1, this.docs.length);
    }
    idf(term) {
        const n = this.docs.length;
        const df = this.df.get(term) ?? 0;
        return Math.log(1 + (n - df + 0.5) / (df + 0.5));
    }
    score(query) {
        const qTerms = [...new Set(tokenize(query))];
        return this.docs.map((doc, index) => {
            const tf = new Map();
            for (const t of doc)
                tf.set(t, (tf.get(t) ?? 0) + 1);
            let score = 0;
            let matched = 0;
            const dl = doc.length;
            const termScore = (t) => {
                const f = tf.get(t) ?? 0;
                if (!f)
                    return 0;
                return (this.idf(t) * f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * dl) / Math.max(1e-9, this.avgdl)));
            };
            for (const q of qTerms) {
                const direct = termScore(q);
                let best = direct;
                let hit = direct > 0;
                for (const s of SYN.get(q) ?? []) {
                    const v = termScore(s) * 0.7; // synonyms count, but less than exact terms
                    if (v > 0)
                        hit = true;
                    if (v > best)
                        best = v;
                }
                score += best;
                if (hit)
                    matched++;
            }
            return { index, score, matched };
        });
    }
    queryTermCount(query) {
        return new Set(tokenize(query)).size;
    }
}
