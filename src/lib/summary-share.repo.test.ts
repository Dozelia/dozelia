import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DOSE_HISTORY_LIMIT } from "@/lib/services/doses";
import { NAUSEA_QUERY_MAX_ROWS, NAUSEA_SUMMARY_LIMIT } from "@/lib/services/nausea";
import { SHARE_LIFETIME_DAYS } from "@/lib/services/summary-share";
import { WEIGHT_HISTORY_LIMIT } from "@/lib/services/weights";

const migration = readFileSync(
  join(__dirname, "../../supabase/migrations/20261015120000_create_summary_shares.sql"),
  "utf8",
);

describe("summary_shares migration mirrors the TS constants", () => {
  it("allows exactly the TS lifetimes", () => {
    expect(migration).toContain(`lifetime_days in (${SHARE_LIFETIME_DAYS.join(", ")})`);
  });

  it("caps the lifetime at the longest TS lifetime", () => {
    expect(migration).toContain(`interval '${Math.max(...SHARE_LIFETIME_DAYS)} days'`);
  });

  it("uses the /summary caps in shared_summary", () => {
    expect(migration).toContain(`limit ${DOSE_HISTORY_LIMIT + 1}\n`);
    expect(migration).toContain(`limit ${DOSE_HISTORY_LIMIT}\n`);
    expect(migration).toContain(`limit ${WEIGHT_HISTORY_LIMIT + 1}\n`);
    expect(migration).toContain(`limit ${NAUSEA_SUMMARY_LIMIT + 1}\n`);
    expect(migration).toContain(`limit ${NAUSEA_QUERY_MAX_ROWS}\n`);
  });
});
