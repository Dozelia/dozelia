/**
 * Finds hard-coded colours in `.astro` / `.tsx` source so a test can fail on them.
 * Dependency-free regex scan: Tailwind palette utilities, arbitrary colour values, literal colours inside
 * `<style>` blocks and `style` attributes, and legacy literal-colour utilities. Token classes pass.
 */

export interface ColorFinding {
  line: number;
  match: string;
}

/** Legacy literal-colour utilities (whole class token). Extend when more are retired. */
export const LEGACY_LITERAL_COLOR_UTILITIES: readonly string[] = ["bg-cosmic"];

const PREFIXES =
  "bg|text|border(?:-[xytblrse])?|from|via|to|ring-offset|ring|outline|fill|stroke|decoration|placeholder|accent|caret|divide|shadow";
const PALETTES =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const SHADES = "50|100|200|300|400|500|600|700|800|900|950";

/** Optional variant chain (`hover:`, `dark:`, `data-[state=open]:` ...) captured as part of the match. */
const VARIANTS = String.raw`(?:[\w\[\]=&>*.-]+:)*!?`;
/** A class token starts after anything but a word char or `-`, and must end the same way. */
const START = String.raw`(?<![\w-])`;
const END = String.raw`(?![\w-])`;
const OPACITY = String.raw`(?:\/(?:\d+|\[[^\]\s]+\]))?`;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const PALETTE_RE = new RegExp(
  `${START}${VARIANTS}(?:${PREFIXES})-(?:(?:${PALETTES})-(?:${SHADES})|white|black)${OPACITY}${END}`,
  "g",
);
const ARBITRARY_RE = new RegExp(
  String.raw`${START}${VARIANTS}(?:${PREFIXES})-\[(?:#|rgba?\(|hsla?\(|oklch\(|oklab\(|lab\(|lch\(|color\()[^\]\s]*\]${OPACITY}${END}`,
  "g",
);
const LEGACY_RE = new RegExp(
  `${START}${VARIANTS}(?:${LEGACY_LITERAL_COLOR_UTILITIES.map(escapeRegExp).join("|")})${OPACITY}${END}`,
  "g",
);

const LITERAL_COLOR_RE =
  /(?<![\w-])(?:#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\()/g;

/** Named CSS colours used as a property value inside style regions (`color: white`). */
const NAMED_COLOR_RE =
  /(?<![\w-])(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|fill|stroke|outline(?:-color)?)\s*:\s*(?:white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|navy|teal|cyan|magenta|silver|maroon|lime|olive|aqua|fuchsia)(?![\w-])/gi;

/** `<style>` bodies, `style="..."` / `style='...'` values and JSX `style={{ ... }}` objects. */
const STYLE_REGION_RE = /<style\b[^>]*>([\s\S]*?)<\/style>|\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\{([\s\S]*?)\}\})/g;

export function findHardCodedColors(source: string): ColorFinding[] {
  const hits: { offset: number; match: string }[] = [];

  for (const re of [PALETTE_RE, ARBITRARY_RE, LEGACY_RE]) {
    for (const m of source.matchAll(re)) hits.push({ offset: m.index, match: m[0] });
  }

  for (const region of source.matchAll(STYLE_REGION_RE)) {
    const groups: (string | undefined)[] = region.slice(1);
    const body = groups.find((g) => g !== undefined) ?? "";
    const bodyStart =
      region.index + region[0].indexOf(body, region[0].startsWith("<style") ? region[0].indexOf(">") : 0);
    for (const re of [LITERAL_COLOR_RE, NAMED_COLOR_RE]) {
      for (const m of body.matchAll(re)) hits.push({ offset: bodyStart + m.index, match: m[0] });
    }
  }

  hits.sort((a, b) => a.offset - b.offset);
  return hits.map(({ offset, match }) => ({
    line: source.slice(0, offset).split("\n").length,
    match,
  }));
}

/** An accepted literal colour: `match` occurs exactly `count` times in `file`, with a written `reason`. */
export interface ColorAllowEntry {
  file: string;
  match: string;
  count: number;
  reason: string;
}

export interface FileColorFinding extends ColorFinding {
  file: string;
}

/**
 * Splits findings into those still blocked and allow-list entries that no longer fit. An entry covers its
 * findings only while the real number of occurrences equals `count`: fewer leaves the entry unused (rotted),
 * more keeps every occurrence blocked, so an exception cannot silently grow.
 */
export function partitionByAllowList(
  findings: readonly FileColorFinding[],
  allow: readonly ColorAllowEntry[],
): { blocked: FileColorFinding[]; unusedEntries: ColorAllowEntry[] } {
  const covered = new Set<FileColorFinding>();
  const unusedEntries: ColorAllowEntry[] = [];
  for (const entry of allow) {
    const hits = findings.filter((f) => f.file === entry.file && f.match === entry.match);
    if (hits.length === entry.count) hits.forEach((f) => covered.add(f));
    if (hits.length < entry.count) unusedEntries.push(entry);
  }
  return { blocked: findings.filter((f) => !covered.has(f)), unusedEntries };
}
