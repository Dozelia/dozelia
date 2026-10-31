import { z } from "zod";
import { DRUGS } from "@/lib/drugs";
import { SHARE_COPY } from "@/lib/errors";
import { NAUSEA_QUERY_MAX_ROWS, nauseaDaysAfterDose } from "@/lib/services/nausea";
import type { createClient } from "@/lib/supabase";
import type { Dose, WeightEntry } from "@/types";

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

// Same set as the CHECK on summary_shares.lifetime_days: change both together.
export const SHARE_LIFETIME_DAYS = [1, 7, 14] as const;
export const DEFAULT_SHARE_LIFETIME_DAYS = 7;

export const ShareCreateSchema = z.object({
  lifetime_days: z
    .enum(SHARE_LIFETIME_DAYS.map(String) as [string, ...string[]], { error: "share_lifetime_invalid" })
    .transform(Number),
  consent: z.literal("1", { error: "share_consent_required" }),
});

// 32 random bytes (256 bits) as unpadded base64url.
export function generateShareToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function isValidShareToken(value: string): boolean {
  return SHARE_TOKEN_PATTERN.test(value);
}

// Lowercase hex SHA-256 of the UTF-8 token; the database computes the same value in shared_summary().
export async function hashShareToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const PUBLIC_SHARE_PATH = /^\/shared\/[A-Za-z0-9_-]+\/?$/;

export function isPublicSharePath(pathname: string): boolean {
  return PUBLIC_SHARE_PATH.test(pathname);
}

export function shareUrl(origin: string, token: string): string {
  return `${origin}/shared/${token}`;
}

const SharedSummarySchema = z.object({
  expires_at: z.string(),
  doses: z.array(z.object({ id: z.string(), drug: z.enum(DRUGS), dose_date: z.string() })),
  weights: z.array(z.object({ id: z.string(), entry_date: z.string(), weight_kg: z.number() })),
  nausea_days: z.array(z.object({ day_date: z.string() })),
  nausea_since: z.array(z.object({ day_date: z.string() })),
});

export interface SharedSummary {
  expiresAt: string;
  doses: Dose[];
  weights: WeightEntry[];
  nauseaDays: { day_date: string }[];
  nauseaSince: string[];
}

// Result of the shared_summary RPC; anything malformed (including null) gives null.
export function parseSharedSummary(json: unknown): SharedSummary | null {
  const parsed = SharedSummarySchema.safeParse(json);
  if (!parsed.success) return null;
  const { expires_at, doses, weights, nausea_days, nausea_since } = parsed.data;
  return {
    expiresAt: expires_at,
    doses,
    weights,
    nauseaDays: nausea_days,
    nauseaSince: nausea_since.map((row) => row.day_date),
  };
}

// Same semantics as loadNauseaCounts: null (no nausea line) with no doses or a possibly cut-off lookup.
export function sharedNauseaCounts(
  doses: Pick<Dose, "id" | "dose_date">[],
  nauseaSince: string[],
  todayIso: string,
): Map<string, number> | null {
  if (doses.length === 0 || nauseaSince.length >= NAUSEA_QUERY_MAX_ROWS) return null;
  return nauseaDaysAfterDose(doses, nauseaSince, todayIso);
}

// Mirrors the "ratelimits" binding in wrangler.jsonc: change both together.
export const SHARE_RATE_LIMIT = { limit: 30, periodSeconds: 60 } as const;

export interface ShareRateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export async function checkShareRateLimit(
  limiter: ShareRateLimiter | undefined,
  ip: string | null,
): Promise<"ok" | "limited" | "unavailable"> {
  if (!limiter) return "unavailable";
  try {
    const { success } = await limiter.limit({ key: ip ?? "unknown" });
    return success ? "ok" : "limited";
  } catch {
    // A failing limiter fails closed too, so the page still answers 503 with its privacy headers.
    return "unavailable";
  }
}

export function formatShareExpiry(iso: string): string {
  return new Date(Date.parse(iso)).toLocaleString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Warsaw",
  });
}

export const ACTIVE_SHARE_LIST_LIMIT = 20;

export const ShareRevokeSchema = z.object({
  share_id: z.uuid({ error: "share_invalid" }),
});

// The owner's active links (not ended, not expired), newest first, one extra row to detect a cut-off.
// Selects explicit columns: never the hash. nowIso is an instant used only to hide expired rows from
// the list; the database still enforces expiry on the public path.
export function activeSharesQuery(supabase: SupabaseClient, nowIso: string) {
  return supabase
    .from("summary_shares")
    .select("id, lifetime_days, created_at, expires_at")
    .is("revoked_at", null)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(ACTIVE_SHARE_LIST_LIMIT + 1);
}

export interface ActiveShareRow {
  id: string;
  lifetime_days: number;
  created_at: string;
  expires_at: string;
}

export interface ActiveShare {
  id: string;
  lifetimeLabel: string;
  createdAt: string;
  expiresAt: string;
}

export function activeSharesView(rows: ActiveShareRow[] | null): { shares: ActiveShare[]; truncated: boolean } {
  const list = rows ?? [];
  const labels: Record<string, string> = SHARE_COPY.lifetimeOptions;
  return {
    shares: list.slice(0, ACTIVE_SHARE_LIST_LIMIT).map((row) => ({
      id: row.id,
      lifetimeLabel: labels[String(row.lifetime_days)] ?? `${row.lifetime_days} dni`,
      createdAt: formatShareExpiry(row.created_at),
      expiresAt: formatShareExpiry(row.expires_at),
    })),
    truncated: list.length > ACTIVE_SHARE_LIST_LIMIT,
  };
}
