import { BM25 } from "./bm25.js";
import type { PolicyDoc } from "./policies.js";

export const GAP = "GAP: needs human input";

export interface Citation {
  file: string;
  /** 1-based line where the quote starts. */
  line: number;
  /** 1-based line where the quote ends. */
  endLine: number;
  quote: string;
  score: number;
}

export interface AnswerResult {
  question: string;
  status: "answered" | "gap";
  answer: string;
  citations: Citation[];
  filesSearched: string[];
  note: string;
}

interface Passage {
  file: string;
  line: number;
  endLine: number;
  text: string;
}

const clean = (s: string) =>
  s
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "") // list markers
    .replace(/^\s*>\s?/, "") // block quotes
    .trim();

/** Split policies into quotable passages (paragraph sentences and list items), keeping exact text and line numbers. */
export function splitPassages(doc: PolicyDoc): Passage[] {
  const lines = doc.text.split(/\r?\n/);
  const out: Passage[] = [];
  const isHeading = (l: string) => /^\s*#{1,6}\s/.test(l);
  const isItem = (l: string) => /^\s*(?:[-*+]|\d+[.)])\s+/.test(l);
  const isTableRow = (l: string) => /^\s*\|/.test(l);
  const isRule = (l: string) => /^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/.test(l);
  const skip = (l: string) => !l.trim() || isHeading(l) || isRule(l);

  let i = 0;
  while (i < lines.length) {
    if (skip(lines[i])) {
      i++;
      continue;
    }
    const block: number[] = [i];
    const standalone = isItem(lines[i]) || isTableRow(lines[i]);
    i++;
    if (!standalone) {
      while (i < lines.length && !skip(lines[i]) && !isItem(lines[i]) && !isTableRow(lines[i])) {
        block.push(i);
        i++;
      }
    } else if (isItem(lines[block[0]])) {
      // continuation lines of a list item (indented, not a new item)
      while (i < lines.length && !skip(lines[i]) && !isItem(lines[i]) && /^\s{2,}\S/.test(lines[i])) {
        block.push(i);
        i++;
      }
    }

    const rawLines = block.map((n) => lines[n]);
    const blockText = rawLines.join("\n");
    const lineOf = (offset: number) => {
      let pos = 0;
      for (let k = 0; k < rawLines.length; k++) {
        pos += rawLines[k].length + 1;
        if (offset < pos) return block[k] + 1;
      }
      return block[block.length - 1] + 1;
    };
    const push = (s: number, e: number) => {
      const seg = blockText.slice(s, e);
      const text = clean(seg).replace(/\s*\|$/, "").replace(/^\|\s*/, "").trim();
      if (text.length < 3 || !/[a-z0-9]/i.test(text)) return;
      // Skip title-like lines (short, no sentence punctuation), e.g. "Incident Response Policy".
      if (!/[.!?:;]$/.test(text) && text.split(/\s+/).length <= 6) return;
      const idx = seg.indexOf(text);
      const absStart = s + Math.max(0, idx);
      out.push({ file: doc.name, line: lineOf(absStart), endLine: lineOf(absStart + text.length - 1), text });
    };
    if (isTableRow(lines[block[0]]) || standalone) {
      push(0, blockText.length);
      continue;
    }
    const re = /(?:[^.!?]|\.(?=\d))+[!?]*(?:[.!?]+(?=\s|$)|$)|(?:[^.!?]|\.(?=\d))+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(blockText))) {
      if (m[0].trim()) push(m.index, m.index + m[0].length);
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  return out;
}

export interface AnswerOptions {
  maxQuotes?: number;
  /** Minimum share of question terms a passage must match (0-1). */
  minCoverage?: number;
}

export function answerQuestion(question: string, docs: PolicyDoc[], opts: AnswerOptions = {}): AnswerResult {
  const maxQuotes = Math.max(1, Math.min(10, opts.maxQuotes ?? 3));
  const minCoverage = opts.minCoverage ?? 0.5;
  const filesSearched = docs.map((d) => d.name);
  const passages = docs.flatMap(splitPassages);
  const gap = (note: string): AnswerResult => ({ question, status: "gap", answer: GAP, citations: [], filesSearched, note });

  if (!question.trim()) return gap("Empty question.");
  if (!passages.length) return gap("No policy text found in the given path.");

  const bm = new BM25(passages.map((p) => p.text));
  const qn = bm.queryTermCount(question);
  if (qn === 0) return gap("The question has no searchable terms.");
  const scored = bm
    .score(question)
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  if (!scored.length) return gap("No policy passage matches the question.");

  const top = scored[0];
  const needed = qn <= 2 ? 1 : Math.ceil(qn * minCoverage);
  if (top.matched < needed) {
    return gap(`Best passage matched only ${top.matched} of ${qn} question terms, below the support threshold.`);
  }

  const chosen = scored
    .filter((s) => s.score >= top.score * 0.5 && s.matched >= top.matched)
    .slice(0, maxQuotes)
    .map((s) => ({ ...passages[s.index], score: Math.round(s.score * 1000) / 1000 }))
    .sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

  const citations: Citation[] = chosen.map((c) => ({
    file: c.file,
    line: c.line,
    endLine: c.endLine,
    quote: c.text,
    score: c.score,
  }));
  const answer = citations
    .map((c) => `"${c.quote}" (${c.file}:${c.line === c.endLine ? c.line : c.line + "-" + c.endLine})`)
    .join("\n");
  return {
    question,
    status: "answered",
    answer,
    citations,
    filesSearched,
    note: "Every quote is copied verbatim from the policy files. Review before sending to a customer.",
  };
}
