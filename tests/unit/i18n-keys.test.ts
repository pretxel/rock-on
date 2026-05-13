import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const ROOT = join(dirname(__filename), "..", "..");
const MESSAGES = JSON.parse(readFileSync(join(ROOT, "messages", "en.json"), "utf8"));

const TARGETS = ["app", "components", "lib"];

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      if (entry === "node_modules" || entry === ".next") continue;
      out.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function resolveKey(namespace: string, key: string): boolean {
  const path = `${namespace}.${key}`.split(".");
  let cur: unknown = MESSAGES;
  for (const segment of path) {
    if (typeof cur !== "object" || cur === null) return false;
    cur = (cur as Record<string, unknown>)[segment];
    if (cur === undefined) return false;
  }
  return true;
}

describe("i18n keys", () => {
  it("every t('…') reference resolves to messages/en.json", () => {
    const files = TARGETS.flatMap((d) => walk(join(ROOT, d)));
    const missing: string[] = [];

    // Pattern: const <name> = useTranslations("namespace") | getTranslations("namespace")
    const declRe =
      /(?:const|let)\s+([a-zA-Z_$][a-zA-Z_$0-9]*)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*["']([^"']+)["']\s*\)/g;

    for (const file of files) {
      const src = readFileSync(file, "utf8");
      const map: Record<string, string> = {};
      for (const m of src.matchAll(declRe)) {
        map[m[1]] = m[2];
      }
      if (Object.keys(map).length === 0) continue;

      for (const [name, ns] of Object.entries(map)) {
        // Find every call `name("key")` or `name("key", ...)`
        const callRe = new RegExp(
          String.raw`(?<![a-zA-Z_$0-9.])` + name + String.raw`\(\s*["']([^"']+)["']`,
          "g",
        );
        for (const m of src.matchAll(callRe)) {
          const key = m[1];
          if (!resolveKey(ns, key)) missing.push(`${file}: ${ns}.${key}`);
        }
      }
    }

    expect(missing).toEqual([]);
  });
});
