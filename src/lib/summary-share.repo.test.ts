import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DOSE_HISTORY_LIMIT } from "@/lib/services/doses";
import { NAUSEA_QUERY_MAX_ROWS, NAUSEA_SUMMARY_LIMIT } from "@/lib/services/nausea";
import { SHARE_LIFETIME_DAYS } from "@/lib/services/summary-share";
import { WEIGHT_HISTORY_LIMIT } from "@/lib/services/weights";

const root = join(__dirname, "../..");
const createMigration = readFileSync(
  join(root, "supabase/migrations/20261015120000_create_summary_shares.sql"),
  "utf8",
);
const revokeMigration = readFileSync(
  join(root, "supabase/migrations/20261031120000_summary_shares_revoke.sql"),
  "utf8",
);
const serviceSource = readFileSync(join(root, "src/lib/services/summary-share.ts"), "utf8");

describe("summary_shares create migration mirrors the TS constants", () => {
  it("allows exactly the TS lifetimes", () => {
    expect(createMigration).toContain(`lifetime_days in (${SHARE_LIFETIME_DAYS.join(", ")})`);
  });

  it("caps the lifetime at the longest TS lifetime", () => {
    expect(createMigration).toContain(`interval '${Math.max(...SHARE_LIFETIME_DAYS)} days'`);
  });
});

// shared_summary is defined in S-44 and redefined in S-45; the live definition is the later one.
describe.each([
  ["S-44 create migration", createMigration],
  ["S-45 revoke migration", revokeMigration],
])("shared_summary in the %s uses the /summary caps", (_name, migration) => {
  it("matches the TS limits", () => {
    expect(migration).toContain(`limit ${DOSE_HISTORY_LIMIT + 1}\n`);
    expect(migration).toContain(`limit ${DOSE_HISTORY_LIMIT}\n`);
    expect(migration).toContain(`limit ${WEIGHT_HISTORY_LIMIT + 1}\n`);
    expect(migration).toContain(`limit ${NAUSEA_SUMMARY_LIMIT + 1}\n`);
    expect(migration).toContain(`limit ${NAUSEA_QUERY_MAX_ROWS}\n`);
  });
});

describe("summary_shares revoke migration", () => {
  it("treats an ended link like an expired one and limits updates to revoked_at", () => {
    expect(revokeMigration).toContain("s.revoked_at is null");
    expect(revokeMigration).toContain("s.expires_at > now()");
    expect(revokeMigration).toContain("grant update (revoked_at)");
  });

  it("adds no delete policy and no table-wide update grant", () => {
    expect(revokeMigration).not.toMatch(/for delete/);
    expect(revokeMigration).not.toMatch(/grant update on/);
  });
});

describe("active share list query", () => {
  it("selects explicit columns and never the token hash", () => {
    const start = serviceSource.indexOf("export function activeSharesQuery");
    const end = serviceSource.indexOf("export interface ActiveShareRow");
    expect(start).toBeGreaterThan(-1);
    const body = serviceSource.slice(start, end);
    expect(body).toContain('.select("id, lifetime_days, created_at, expires_at")');
    expect(body).not.toContain("token_hash");
  });
});
