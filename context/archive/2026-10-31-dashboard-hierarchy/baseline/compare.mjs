// Proof for S-47: per state, the sorted <main> text lines before and after must be identical (blocks may only move).
// Usage: node compare.mjs <before-dir> <after-dir>
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const [beforeDir, afterDir] = process.argv.slice(2);
if (!beforeDir || !afterDir) throw new Error("usage: node compare.mjs <before-dir> <after-dir>");

const states = new Set(
  [...readdirSync(beforeDir), ...readdirSync(afterDir)]
    .filter((f) => f.endsWith(".main.txt"))
    .map((f) => f.replace(".main.txt", "")),
);
const lines = (file) => readFileSync(file, "utf8").split("\n").filter(Boolean);

let failed = 0;
for (const name of [...states].sort()) {
  const b = join(beforeDir, `${name}.main.txt`);
  const a = join(afterDir, `${name}.main.txt`);
  if (!existsSync(b) || !existsSync(a)) {
    console.log(`FAIL ${name}: missing on ${existsSync(b) ? "after" : "before"} side`);
    failed++;
    continue;
  }
  const before = lines(b);
  const after = lines(a);
  const counts = new Map();
  for (const l of before) counts.set(l, (counts.get(l) ?? 0) + 1);
  for (const l of after) counts.set(l, (counts.get(l) ?? 0) - 1);
  const diff = [...counts].filter(([, n]) => n !== 0);
  if (diff.length === 0) {
    console.log(`OK   ${name}: multiset equal (${before.length} lines)`);
  } else {
    failed++;
    console.log(`FAIL ${name}: multiset differs`);
    for (const [l, n] of diff) console.log(`  ${n > 0 ? "only before" : "only after"} x${Math.abs(n)}: ${l}`);
  }
  // Ordered diff for the record: lines in a different position.
  const moved = after.filter((l, i) => before[i] !== l).length;
  console.log(`     ordered: ${moved} of ${after.length} lines at a different position`);
}
process.exit(failed ? 1 : 0);
