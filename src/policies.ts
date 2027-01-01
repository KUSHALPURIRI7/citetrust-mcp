import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

export interface PolicyDoc {
  /** Path shown in citations (relative to the folder that was passed, or the file name). */
  name: string;
  text: string;
}

const EXTENSIONS = new Set([".md", ".markdown", ".txt"]);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 500;

/** Load .md/.txt policy files from a file or a folder (searched recursively). */
export function loadPolicies(path: string): PolicyDoc[] {
  const abs = resolve(path);
  let st;
  try {
    st = statSync(abs);
  } catch {
    throw new Error(`Policy path not found: ${path}`);
  }
  if (st.isFile()) {
    if (!EXTENSIONS.has(extname(abs).toLowerCase())) {
      throw new Error(`Unsupported file type (use .md or .txt): ${path}`);
    }
    return [{ name: abs.split(/[\\/]/).pop()!, text: readFileSync(abs, "utf8") }];
  }
  if (!st.isDirectory()) throw new Error(`Not a file or folder: ${path}`);

  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.isFile() && EXTENSIONS.has(extname(entry.name).toLowerCase())) files.push(p);
      if (files.length > MAX_FILES) throw new Error(`Too many policy files (limit ${MAX_FILES}).`);
    }
  };
  walk(abs);
  return files.map((f) => {
    if (statSync(f).size > MAX_FILE_BYTES) throw new Error(`Policy file too large: ${f}`);
    return { name: relative(abs, f).split("\\").join("/"), text: readFileSync(f, "utf8") };
  });
}
