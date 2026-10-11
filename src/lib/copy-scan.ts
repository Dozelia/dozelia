/**
 * Finds English user-facing copy in `.astro` / `.tsx` / `.ts` source so a test can fail on it.
 * Line/regex-free of any parser dependency: a small hand-rolled walker over code, JSX and Astro templates.
 */

export type CopyKind = "astro" | "tsx" | "ts";

export interface CopyFinding {
  line: number;
  word: string;
  text: string;
}

/** English-only words (Polish shares `a`, `i`, `to`, `do`, `na`, `plan`, `stop`, ... so none of those belong here). */
export const ENGLISH_MARKERS: readonly string[] = [
  "the",
  "your",
  "you",
  "and",
  "with",
  "of",
  "is",
  "are",
  "for",
  "please",
  "enter",
  "password",
  "required",
  "sign",
  "account",
  "back",
  "show",
  "select",
  "save",
  "saved",
  "delete",
  "profile",
  "weight",
  "goal",
  "meal",
  "meals",
  "protein",
  "today",
  "next",
  "not",
  "has",
  "have",
  "been",
  "this",
  "from",
  "day",
  "days",
  "week",
  "weeks",
  "weekly",
  "dose",
  "medication",
  "advice",
  "only",
  "create",
  "remove",
  "edit",
  "therapy",
  "when",
  "current",
  "welcome",
  "dashboard",
  "type",
  "confirm",
  "hide",
  "characters",
  "match",
  "valid",
];

/** Tokens that are legitimately English-looking in Polish copy (brand, drug names, API contract, citations). */
export const COPY_ALLOW_LIST: readonly string[] = [
  "Dozelia",
  "Ozempic",
  "Mounjaro",
  "Wegovy",
  "Supabase",
  "DELETE",
  "Am J Clin Nutr",
];

const SKIPPED_ATTRIBUTES = new Set([
  "class",
  "className",
  "class:list",
  "href",
  "src",
  "id",
  "name",
  "type",
  "value",
  "action",
  "method",
  "autoComplete",
  "autocomplete",
  "htmlFor",
  "for",
  "rel",
  "target",
  "style",
  "role",
]);

const VISIBLE_ATTRIBUTES = new Set([
  "placeholder",
  "aria-label",
  "aria-description",
  "title",
  "alt",
  "label",
  "content",
]);

const VOID_ELEMENTS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
]);

const MARKER_SET = new Set(ENGLISH_MARKERS);

interface Segment {
  offset: number;
  text: string;
  /** Always scanned (JSX/template text, user-visible attributes) vs. subject to the JS-literal heuristic. */
  always: boolean;
}

const isVisibleAttribute = (name: string) => VISIBLE_ATTRIBUTES.has(name) || /(Text|Label)$/.test(name);

class Walker {
  readonly segments: Segment[] = [];

  constructor(
    private readonly src: string,
    private readonly jsx: boolean,
  ) {}

  private add(offset: number, text: string, always: boolean) {
    if (text.trim()) this.segments.push({ offset, text, always });
  }

  private jsxAllowedAt(i: number): boolean {
    if (!this.jsx || !/[A-Za-z>]/.test(this.src[i + 1] ?? "")) return false;
    let j = i - 1;
    while (j >= 0 && /\s/.test(this.src[j])) j--;
    if (j < 0) return true;
    if (/[(,=?:&|{};[>!]/.test(this.src[j])) return true;
    const before = this.src.slice(Math.max(0, j - 8), j + 1);
    return /(?:^|[^\w$])(?:return|default)$/.test(before);
  }

  /** Walks JS/TS code from `i`; stops at `limit`, or at the unmatched `}` when `inBrace`. Returns the next index. */
  code(i: number, limit: number, inBrace: boolean): number {
    const { src } = this;
    let depth = 0;
    while (i < limit) {
      const c = src[i];
      if (c === "/" && src[i + 1] === "/") {
        while (i < limit && src[i] !== "\n") i++;
      } else if (c === "/" && src[i + 1] === "*") {
        const end = src.indexOf("*/", i + 2);
        i = end === -1 ? limit : end + 2;
      } else if (c === '"' || c === "'") {
        let j = i + 1;
        while (j < limit && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
        const lead = src.slice(Math.max(0, i - 200), i);
        const isModuleSpecifier = /(?:\bfrom|\bimport)\s*$/.test(lead);
        const isClassCall = /\b(?:cn|clsx|twMerge|cva)\([^()]*$/.test(lead);
        if (!isModuleSpecifier && !isClassCall) this.add(i + 1, src.slice(i + 1, j), false);
        i = j + 1;
      } else if (c === "`") {
        i = this.template(i + 1, limit);
      } else if (c === "{") {
        depth++;
        i++;
      } else if (c === "}") {
        if (depth === 0 && inBrace) return i + 1;
        depth--;
        i++;
      } else if (c === "<" && this.jsxAllowedAt(i)) {
        i = this.element(i, limit);
      } else {
        i++;
      }
    }
    return i;
  }

  private template(i: number, limit: number): number {
    const { src } = this;
    let start = i;
    while (i < limit && src[i] !== "`") {
      if (src[i] === "\\") {
        i += 2;
      } else if (src[i] === "$" && src[i + 1] === "{") {
        this.add(start, src.slice(start, i), false);
        i = this.code(i + 2, limit, true);
        start = i;
      } else {
        i++;
      }
    }
    this.add(start, src.slice(start, i), false);
    return i + 1;
  }

  /** Parses one element starting at `<`, including its children. Returns the index after it. */
  private element(i: number, limit: number): number {
    const { src } = this;
    i++;
    if (src[i] === ">") return this.children(i + 1, limit);

    const nameMatch = /^[\w.:$-]+/.exec(src.slice(i, i + 80));
    const name = nameMatch?.[0] ?? "";
    i += name.length;

    for (;;) {
      while (i < limit && /\s/.test(src[i])) i++;
      if (i >= limit) return i;
      if (src[i] === "/" && src[i + 1] === ">") return i + 2;
      if (src[i] === ">") {
        i++;
        break;
      }
      if (src[i] === "{") {
        const mark = this.segments.length;
        i = this.code(i + 1, limit, true);
        this.segments.length = mark;
        continue;
      }
      const attr = /^[^\s=/>{]+/.exec(src.slice(i, i + 80))?.[0] ?? "";
      if (!attr) {
        i++;
        continue;
      }
      i += attr.length;
      while (i < limit && /\s/.test(src[i])) i++;
      if (src[i] !== "=") continue;
      i++;
      while (i < limit && /\s/.test(src[i])) i++;
      const skipped = SKIPPED_ATTRIBUTES.has(attr);
      if (src[i] === '"' || src[i] === "'") {
        const end = src.indexOf(src[i], i + 1);
        const stop = end === -1 ? limit : end;
        if (!skipped) this.add(i + 1, src.slice(i + 1, stop), isVisibleAttribute(attr));
        i = stop + 1;
      } else if (src[i] === "{") {
        const mark = this.segments.length;
        i = this.code(i + 1, limit, true);
        if (skipped) this.segments.length = mark;
        else if (isVisibleAttribute(attr)) {
          for (let k = mark; k < this.segments.length; k++) this.segments[k].always = true;
        }
      }
    }

    if (VOID_ELEMENTS.has(name)) return i;
    if (name === "script" || name === "style") {
      const close = src.indexOf(`</${name}`, i);
      const end = close === -1 ? limit : close;
      if (name === "script") this.code(i, end, false);
      const closeEnd = src.indexOf(">", end);
      return closeEnd === -1 ? limit : closeEnd + 1;
    }
    return this.children(i, limit);
  }

  /**
   * A literal inside a children expression is rendered when it is a ternary branch, a fallback or the whole
   * expression (`{n === 1 ? "day" : "days"}`, `{x ?? "none"}`); comparison operands (`kind === "goal"`) stay code.
   */
  private markRenderedLiterals(from: number) {
    for (let k = from; k < this.segments.length; k++) {
      const segment = this.segments[k];
      const lead = this.src.slice(Math.max(0, segment.offset - 21), segment.offset - 1).trimEnd();
      if (!segment.always && /(?:[?:{]|\|\||\?\?|&&)$/.test(lead)) segment.always = true;
    }
  }

  /** Walks element children / template text until the closing tag (or `limit`). Returns the index after it. */
  children(i: number, limit: number): number {
    const { src } = this;
    let textStart = i;
    const flush = (end: number) => {
      this.add(textStart, src.slice(textStart, end), true);
    };
    while (i < limit) {
      const c = src[i];
      if (c === "<") {
        const next = src[i + 1] ?? "";
        if (next === "/") {
          flush(i);
          const close = src.indexOf(">", i);
          return close === -1 ? limit : close + 1;
        }
        if (next === "!") {
          flush(i);
          const close = src.indexOf(">", i);
          i = close === -1 ? limit : close + 1;
          textStart = i;
        } else if (/[A-Za-z>]/.test(next)) {
          flush(i);
          i = this.element(i, limit);
          textStart = i;
        } else {
          i++;
        }
      } else if (c === "{") {
        flush(i);
        const mark = this.segments.length;
        i = this.code(i + 1, limit, true);
        this.markRenderedLiterals(mark);
        textStart = i;
      } else {
        i++;
      }
    }
    flush(limit);
    return limit;
  }
}

function blank(text: string, from: number, to: number): string {
  return text.slice(0, from) + " ".repeat(to - from) + text.slice(to);
}

function wordsIn(text: string): { word: string; index: number }[] {
  let masked = text;
  for (const m of text.matchAll(/https?:\/\/\S+/g)) masked = blank(masked, m.index, m.index + m[0].length);
  for (const phrase of COPY_ALLOW_LIST) {
    let from = masked.indexOf(phrase);
    while (from !== -1) {
      masked = blank(masked, from, from + phrase.length);
      from = masked.indexOf(phrase, from + phrase.length);
    }
  }
  return [...masked.matchAll(/[A-Za-z0-9_ĄĆĘŁŃÓŚŹŻąćęłńóśźż]+/g)].map((m) => ({ word: m[0], index: m.index }));
}

export function findEnglishCopy(source: string, kind: CopyKind): CopyFinding[] {
  const walker = new Walker(source, kind !== "ts");

  if (kind === "astro") {
    const fence = /^\s*---[^\S\n]*\n/.exec(source);
    if (fence) {
      const close = source.indexOf("\n---", fence[0].length - 1);
      const fmEnd = close === -1 ? source.length : close;
      walker.code(fence[0].length, fmEnd, false);
      walker.children(close === -1 ? source.length : close + 4, source.length);
    } else {
      walker.children(0, source.length);
    }
  } else {
    walker.code(0, source.length, false);
  }

  const lineStarts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === "\n") lineStarts.push(i + 1);
  const lineAt = (offset: number) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };

  const findings: CopyFinding[] = [];
  for (const { offset, text, always } of walker.segments) {
    if (!always && !/\s/.test(text) && !/^[A-Z]/.test(text)) continue;
    // Comma-separated lowercase identifier lists (e.g. Supabase column selects) are code, not copy.
    if (!always && /^[a-z][a-z0-9_]*(?:\s*,\s*[a-z][a-z0-9_]*)+$/.test(text.trim())) continue;
    const display = text.replace(/\s+/g, " ").trim();
    for (const { word, index } of wordsIn(text)) {
      const lower = word.toLowerCase();
      if (MARKER_SET.has(lower)) findings.push({ line: lineAt(offset + index), word: lower, text: display });
    }
  }
  return findings;
}
