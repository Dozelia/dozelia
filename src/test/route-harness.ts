// Test-only harness: runs Astro API route handlers under plain Vitest with a stubbed Supabase client.
// Recipe: context/foundation/test-plan.md §6.6. Never import this from production code.
// Two reads of one table (e.g. the latest dose and the history) are told apart by an optional matcher on
// `stub.fail` / `stub.rows` that sees the chain's recorded filters; call order never decides the result.
import type { APIContext } from "astro";
import { expect, vi, type MockInstance } from "vitest";
import { ERROR_MESSAGES } from "@/lib/errors";

export type Operation = "select" | "insert" | "update" | "upsert" | "delete";

export interface StubError {
  code?: string;
  message: string;
  status?: number;
  name?: string;
}

export interface StubResult {
  data: unknown;
  error: StubError | null;
}

export interface StubCall {
  table: string;
  operation: Operation;
  filters: [string, ...unknown[]][];
}

/** Selects the calls a result applies to, from the chain's recorded filters (`eq`, `gte`, `limit`, …). */
export type FilterMatcher = (filters: StubCall["filters"]) => boolean;

interface MatchedResult {
  table: string;
  operation: Operation;
  match: FilterMatcher;
  result: StubResult;
}

export const TEST_USER_ID = "00000000-0000-4000-8000-000000000001";

const results = new Map<string, StubResult>();
const matched: MatchedResult[] = [];
const calls: StubCall[] = [];
let configured = true;

function resultKey(table: string, operation: Operation): string {
  return `${table}:${operation}`;
}

// A mutation answers one affected row by default, so success paths that count rows pass without setup.
function defaultResult(operation: Operation): StubResult {
  return { data: operation === "select" ? [] : [{ id: "stub-row" }], error: null };
}

// The newest matching rule wins, then the table-level result, then the default.
function resultFor(call: StubCall, operation: Operation): StubResult {
  for (let i = matched.length - 1; i >= 0; i--) {
    const rule = matched[i];
    if (rule.table === call.table && rule.operation === operation && rule.match(call.filters)) return rule.result;
  }
  return results.get(resultKey(call.table, operation)) ?? defaultResult(operation);
}

function setResult(table: string, operation: Operation, result: StubResult, match?: FilterMatcher): void {
  if (match) matched.push({ table, operation, match, result });
  else results.set(resultKey(table, operation), result);
}

// Mirrors the PostgREST builder methods the routes use; any chain is awaitable, like the real one.
class QueryBuilder implements PromiseLike<StubResult> {
  private readonly call: StubCall;
  private mutation: Operation | null = null;

  constructor(table: string) {
    this.call = { table, operation: "select", filters: [] };
    calls.push(this.call);
  }

  private mutate(operation: Operation): this {
    this.mutation = operation;
    this.call.operation = operation;
    return this;
  }

  private filter(name: string, ...args: unknown[]): this {
    this.call.filters.push([name, ...args]);
    return this;
  }

  insert(..._args: unknown[]): this {
    return this.mutate("insert");
  }
  update(..._args: unknown[]): this {
    return this.mutate("update");
  }
  upsert(..._args: unknown[]): this {
    return this.mutate("upsert");
  }
  delete(..._args: unknown[]): this {
    return this.mutate("delete");
  }
  // `.update(...).select("id")` stays an update: select only names the operation of a plain read.
  select(..._args: unknown[]): this {
    return this;
  }
  eq(...args: unknown[]): this {
    return this.filter("eq", ...args);
  }
  gte(...args: unknown[]): this {
    return this.filter("gte", ...args);
  }
  is(...args: unknown[]): this {
    return this.filter("is", ...args);
  }
  order(...args: unknown[]): this {
    return this.filter("order", ...args);
  }
  range(...args: unknown[]): this {
    return this.filter("range", ...args);
  }
  limit(...args: unknown[]): this {
    return this.filter("limit", ...args);
  }
  single(): this {
    return this;
  }
  maybeSingle(): this {
    return this;
  }

  then<TResult1 = StubResult, TResult2 = never>(
    onfulfilled?: ((value: StubResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    const operation = this.mutation ?? "select";
    const result = resultFor(this.call, operation);
    return Promise.resolve(result).then(onfulfilled, onrejected);
  }
}

function makeAuth() {
  return {
    getUser: vi.fn(() => Promise.resolve({ data: { user: null }, error: null as StubError | null })),
    signInWithPassword: vi.fn(() => Promise.resolve({ data: {}, error: null as StubError | null })),
    signUp: vi.fn(() => Promise.resolve({ data: {}, error: null as StubError | null })),
    signOut: vi.fn(() => Promise.resolve({ error: null as StubError | null })),
    admin: {
      deleteUser: vi.fn(() => Promise.resolve({ data: {}, error: null as StubError | null })),
    },
  };
}

function makeClient() {
  return {
    from: (table: string) => new QueryBuilder(table),
    auth: makeAuth(),
  };
}

let client = makeClient();

export const stub = {
  /** The client the mocked factories hand out; its `auth` fns are configurable `vi.fn`s. */
  get client() {
    return client;
  },
  /** Every `from(table)` chain built since the last reset, with its final operation and filters. */
  get calls(): readonly StubCall[] {
    return calls;
  },
  /** Fails every `table`/`operation` call, or with `match` only the calls whose recorded filters it accepts. */
  fail(table: string, operation: Operation, error: StubError, match?: FilterMatcher) {
    setResult(table, operation, { data: null, error }, match);
  },
  /** Answers `data` to every `table`/`operation` call, or with `match` only the calls whose filters it accepts. */
  rows(table: string, operation: Operation, data: unknown, match?: FilterMatcher) {
    setResult(table, operation, { data, error: null }, match);
  },
  /** Makes every factory return null, like a deployment without SUPABASE_URL / keys. */
  unconfigured() {
    configured = false;
  },
  reset() {
    results.clear();
    matched.length = 0;
    calls.length = 0;
    configured = true;
    client = makeClient();
  },
};

// Replacements for the real modules, handed to vi.mock factories (see test-plan §6.6).
export const supabaseModule = {
  createClient: () => (configured ? client : null),
  createAnonClient: () => (configured ? client : null),
};

export const supabaseAdminModule = {
  createAdminClient: () => (configured ? client : null),
};

interface RouteContextOptions {
  url: string;
  method?: string;
  form?: Record<string, string | string[]>;
  user?: { id: string } | null;
}

/** The slice of Astro's APIContext the route handlers and middleware read. */
export function routeContext({ url, method = "POST", form = {}, user }: RouteContextOptions): APIContext {
  const target = new URL(url, "http://localhost");
  let init: RequestInit = { method };
  if (method !== "GET") {
    const body = new FormData();
    for (const [name, value] of Object.entries(form)) {
      for (const item of Array.isArray(value) ? value : [value]) body.append(name, item);
    }
    init = { method, body };
  }
  return {
    request: new Request(target, init),
    url: target,
    cookies: {},
    locals: { user: user === undefined ? { id: TEST_USER_ID } : user },
    redirect: (path: string, status = 302) => new Response(null, { status, headers: { Location: path } }),
  } as unknown as APIContext;
}

/** Silences and records console.error for the current test. */
export function spyOnConsoleError(): MockInstance<typeof console.error> {
  return vi.spyOn(console, "error").mockImplementation(() => undefined);
}

function redirectTarget(response: Response): URL {
  expect(response.status).toBe(302);
  return new URL(response.headers.get("Location") ?? "", "http://localhost");
}

/** Asserts a redirect to `page` carrying a catalogue error code in `param` and no success code; returns the code. */
export function expectErrorRedirect(response: Response, page: string, param = "error"): string {
  const target = redirectTarget(response);
  expect(target.pathname).toBe(page);
  expect(target.searchParams.has("success")).toBe(false);
  const code = target.searchParams.get(param) ?? "";
  expect(Object.keys(ERROR_MESSAGES)).toContain(code);
  return code;
}

/** Asserts a redirect to `page` with `success=<code>` and no error. */
export function expectSuccessRedirect(response: Response, page: string, code: string): void {
  const target = redirectTarget(response);
  expect(target.pathname).toBe(page);
  expect(target.searchParams.get("success")).toBe(code);
  expect(target.searchParams.has("error")).toBe(false);
}

/** Asserts console.error received an object argument whose `code` equals `code`. */
export function expectLoggedCode(spy: MockInstance<typeof console.error>, code: string): void {
  const logged = spy.mock.calls.some((args: unknown[]) =>
    args.some((arg) => typeof arg === "object" && arg !== null && (arg as { code?: unknown }).code === code),
  );
  expect(logged, `console.error was not called with code ${code}`).toBe(true);
}
