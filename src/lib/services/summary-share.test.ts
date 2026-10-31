import { describe, expect, it, vi } from "vitest";
import { NAUSEA_QUERY_MAX_ROWS } from "./nausea";
import {
  ACTIVE_SHARE_LIST_LIMIT,
  SHARE_RATE_LIMIT,
  SHARE_TOKEN_PATTERN,
  ShareCreateSchema,
  ShareRevokeSchema,
  activeSharesView,
  checkShareRateLimit,
  formatShareExpiry,
  generateShareToken,
  hashShareToken,
  isPublicSharePath,
  isValidShareToken,
  parseSharedSummary,
  shareUrl,
  sharedNauseaCounts,
} from "./summary-share";

function firstCode(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("generateShareToken", () => {
  it("makes 43-character base64url tokens", () => {
    for (let i = 0; i < 20; i++) {
      const token = generateShareToken();
      expect(token).toHaveLength(43);
      expect(SHARE_TOKEN_PATTERN.test(token)).toBe(true);
    }
  });

  it("does not repeat", () => {
    const tokens = new Set(Array.from({ length: 50 }, () => generateShareToken()));
    expect(tokens.size).toBe(50);
  });
});

describe("isValidShareToken", () => {
  it("accepts a generated token and rejects other shapes", () => {
    expect(isValidShareToken(generateShareToken())).toBe(true);
    expect(isValidShareToken("a".repeat(42))).toBe(false);
    expect(isValidShareToken("a".repeat(44))).toBe(false);
    expect(isValidShareToken(`${"a".repeat(42)}=`)).toBe(false);
    expect(isValidShareToken("")).toBe(false);
  });
});

describe("hashShareToken", () => {
  it("matches the SHA-256 vector pinned in summary_share_link.test.sql", async () => {
    expect(await hashShareToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("is 64 lowercase hex characters", async () => {
    expect(await hashShareToken(generateShareToken())).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("isPublicSharePath", () => {
  it.each(["/shared/abc", "/shared/abc/", `/shared/${"a".repeat(43)}`])("accepts %s", (path) => {
    expect(isPublicSharePath(path)).toBe(true);
  });

  it.each([
    "/shared",
    "/shared/",
    "/shared/a/b",
    "/sharedx/a",
    "/summary/share",
    "/summary",
    "/shared/a%3Fx",
    "/shared/a.b",
  ])("rejects %s", (path) => {
    expect(isPublicSharePath(path)).toBe(false);
  });
});

describe("shareUrl", () => {
  it("joins origin and token", () => {
    expect(shareUrl("https://example.test", "tok")).toBe("https://example.test/shared/tok");
  });
});

describe("ShareCreateSchema", () => {
  it.each([
    ["1", 1],
    ["7", 7],
    ["14", 14],
  ])("accepts %s days with consent", (value, days) => {
    const result = ShareCreateSchema.safeParse({ lifetime_days: value, consent: "1" });
    expect(result.success).toBe(true);
    expect(result.data?.lifetime_days).toBe(days);
  });

  it("rejects other lifetimes", () => {
    for (const value of ["30", "0", "", "7.5", "abc"]) {
      expect(firstCode(ShareCreateSchema.safeParse({ lifetime_days: value, consent: "1" }))).toBe(
        "share_lifetime_invalid",
      );
    }
    expect(firstCode(ShareCreateSchema.safeParse({ consent: "1" }))).toBe("share_lifetime_invalid");
  });

  it("requires consent", () => {
    expect(firstCode(ShareCreateSchema.safeParse({ lifetime_days: "7" }))).toBe("share_consent_required");
    expect(firstCode(ShareCreateSchema.safeParse({ lifetime_days: "7", consent: "0" }))).toBe("share_consent_required");
    expect(firstCode(ShareCreateSchema.safeParse({ lifetime_days: "7", consent: "on" }))).toBe(
      "share_consent_required",
    );
  });
});

describe("parseSharedSummary", () => {
  const valid = {
    expires_at: "2026-10-22T10:00:00+00:00",
    doses: [{ id: "d1", drug: "ozempic", dose_date: "2026-10-01" }],
    weights: [{ id: "w1", entry_date: "2026-10-01", weight_kg: 82.5 }],
    nausea_days: [{ day_date: "2026-10-02" }],
    nausea_since: [{ day_date: "2026-10-02" }],
  };

  it("maps a valid result", () => {
    expect(parseSharedSummary(valid)).toEqual({
      expiresAt: "2026-10-22T10:00:00+00:00",
      doses: valid.doses,
      weights: valid.weights,
      nauseaDays: [{ day_date: "2026-10-02" }],
      nauseaSince: ["2026-10-02"],
    });
  });

  it("returns null for null, missing keys and wrongly typed values", () => {
    expect(parseSharedSummary(null)).toBeNull();
    expect(parseSharedSummary("x")).toBeNull();
    expect(parseSharedSummary({ ...valid, doses: undefined })).toBeNull();
    expect(
      parseSharedSummary({ ...valid, weights: [{ id: "w1", entry_date: "2026-10-01", weight_kg: "82.5" }] }),
    ).toBeNull();
    expect(
      parseSharedSummary({ ...valid, doses: [{ id: "d1", drug: "unknown", dose_date: "2026-10-01" }] }),
    ).toBeNull();
  });
});

describe("sharedNauseaCounts", () => {
  const doses = [{ id: "d1", dose_date: "2026-10-01" }];

  it("is null without doses", () => {
    expect(sharedNauseaCounts([], ["2026-10-02"], "2026-10-10")).toBeNull();
  });

  it("is null when the lookup may have been cut off", () => {
    const rows = Array.from({ length: NAUSEA_QUERY_MAX_ROWS }, () => "2026-10-02");
    expect(sharedNauseaCounts(doses, rows, "2026-10-10")).toBeNull();
  });

  it("counts nausea days after a dose otherwise", () => {
    expect(sharedNauseaCounts(doses, ["2026-10-02", "2026-10-03"], "2026-10-10")?.get("d1")).toBe(2);
    expect(sharedNauseaCounts(doses, [], "2026-10-10")?.get("d1")).toBe(0);
  });
});

describe("checkShareRateLimit", () => {
  it("allows when the limiter says success", async () => {
    const limit = vi.fn().mockResolvedValue({ success: true });
    expect(await checkShareRateLimit({ limit }, "1.2.3.4")).toBe("ok");
    expect(limit).toHaveBeenCalledWith({ key: "1.2.3.4" });
  });

  it("limits when the limiter says no", async () => {
    expect(await checkShareRateLimit({ limit: () => Promise.resolve({ success: false }) }, "1.2.3.4")).toBe("limited");
  });

  it("keys on 'unknown' without an IP", async () => {
    const limit = vi.fn().mockResolvedValue({ success: true });
    await checkShareRateLimit({ limit }, null);
    expect(limit).toHaveBeenCalledWith({ key: "unknown" });
  });

  it("is unavailable without a limiter (fails closed)", async () => {
    expect(await checkShareRateLimit(undefined, "1.2.3.4")).toBe("unavailable");
  });

  it("is unavailable when the limiter throws (fails closed)", async () => {
    const limit = vi.fn().mockRejectedValue(new Error("binding error"));
    expect(await checkShareRateLimit({ limit }, "1.2.3.4")).toBe("unavailable");
  });

  it("pins the limit", () => {
    expect(SHARE_RATE_LIMIT).toEqual({ limit: 30, periodSeconds: 60 });
  });
});

describe("formatShareExpiry", () => {
  it("shows Warsaw date and time", () => {
    // 2026-10-22T10:30Z is 12:30 in Warsaw (CEST).
    expect(formatShareExpiry("2026-10-22T10:30:00Z")).toContain("12:30");
    expect(formatShareExpiry("2026-10-22T10:30:00Z")).toContain("2026");
  });
});

describe("activeSharesView", () => {
  const row = (n: number, lifetime = 7) => ({
    id: `id-${n}`,
    lifetime_days: lifetime,
    created_at: "2026-10-31T10:30:00Z",
    expires_at: "2026-11-07T10:30:00Z",
  });

  it("returns an empty list for null and for no rows", () => {
    expect(activeSharesView(null)).toEqual({ shares: [], truncated: false });
    expect(activeSharesView([])).toEqual({ shares: [], truncated: false });
  });

  it("keeps all rows up to the cap without truncating", () => {
    const view = activeSharesView(Array.from({ length: ACTIVE_SHARE_LIST_LIMIT }, (_, i) => row(i)));
    expect(view.shares).toHaveLength(ACTIVE_SHARE_LIST_LIMIT);
    expect(view.truncated).toBe(false);
  });

  it("caps at 20 and sets truncated for 21 rows", () => {
    const view = activeSharesView(Array.from({ length: ACTIVE_SHARE_LIST_LIMIT + 1 }, (_, i) => row(i)));
    expect(view.shares).toHaveLength(20);
    expect(view.shares.at(-1)?.id).toBe("id-19");
    expect(view.truncated).toBe(true);
  });

  it.each([
    [1, "1 dzień"],
    [7, "7 dni"],
    [14, "14 dni"],
  ])("labels a %s-day link as %s", (days, label) => {
    expect(activeSharesView([row(1, days)]).shares[0]?.lifetimeLabel).toBe(label);
  });

  it("formats created and expiry dates in Warsaw time", () => {
    const [share] = activeSharesView([row(1)]).shares;
    expect(share.createdAt).toBe(formatShareExpiry("2026-10-31T10:30:00Z"));
    expect(share.createdAt).toContain("11:30");
    expect(share.expiresAt).toBe(formatShareExpiry("2026-11-07T10:30:00Z"));
    expect(share.expiresAt).toContain("11:30");
  });

  it("exposes nothing but id, label and dates", () => {
    const [share] = activeSharesView([row(1)]).shares;
    expect(Object.keys(share).sort()).toEqual(["createdAt", "expiresAt", "id", "lifetimeLabel"]);
  });
});

describe("ShareRevokeSchema", () => {
  it("accepts a uuid", () => {
    expect(ShareRevokeSchema.safeParse({ share_id: "aaaaaaaa-3333-4000-8000-00000000000a" }).success).toBe(true);
  });

  it.each([{}, { share_id: "" }, { share_id: "not-a-uuid" }, { share_id: 5 }])(
    "rejects %j with share_invalid",
    (input) => {
      const result = ShareRevokeSchema.safeParse(input);
      expect(result.success).toBe(false);
      expect(firstCode(result)).toBe("share_invalid");
    },
  );
});
