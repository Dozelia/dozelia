import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Built from parts so the repo-wide back-link scan (app-shell.repo.test.ts) does not flag this file.
const BACK_LINK_TEXT = ["Wróć", "do", "panelu"].join(" ");
const read = (path: string) => readFileSync(join(__dirname, path), "utf8");
const deleteForm = read("../components/profile/DeleteAccountForm.tsx");
const profile = read("../pages/profile.astro");
const taper = read("../pages/taper.astro");

// Pins what the round-2 restyle of /profile and /taper must not break (S-52).
describe("account deletion form", () => {
  it("keeps the typed DELETE confirmation gate", () => {
    expect(deleteForm).toContain('CONFIRM_TEXT = "DELETE"');
    expect(deleteForm).toContain("disabled={value !== CONFIRM_TEXT || pending}");
  });
});

describe("taper page", () => {
  it("renders the disclaimer from its constant", () => {
    expect(taper).toContain("{TAPER_DISCLAIMER.heading}");
    expect(taper).toContain("{TAPER_DISCLAIMER.body}");
  });

  it("formats every dose through formatPlDecimal", () => {
    const doseLines = taper.split("\n").filter((line) => / mg\b/.test(line) && !line.trim().startsWith("//"));
    expect(doseLines.length).toBeGreaterThan(0);
    for (const line of doseLines) expect(line).toContain("formatPlDecimal");
    expect(taper).not.toContain(".toFixed");
    expect(taper).not.toMatch(/String\((dose|step\.doseMg)\)\s*}\s*mg/);
  });

  it("disables only submit buttons while busy, never the selects", () => {
    const script = taper.slice(taper.indexOf("<script>"));
    expect(script).not.toMatch(/querySelector(All)?<HTMLSelectElement>|["']select/);
    const assignments = script.match(/\.disabled\s*=/g) ?? [];
    expect(assignments).toHaveLength(1);
    expect(script).toMatch(/button\[type='submit'\]"\)\.forEach\(\(button\) => \{\s*button\.disabled = busy;/);
  });
});

describe("profile and taper pages", () => {
  it("have no back link and no prototype-only text", () => {
    for (const source of [profile, taper]) {
      expect(source).not.toContain(BACK_LINK_TEXT);
      expect(source).not.toContain('href="/dashboard"');
      for (const text of ["Brak harmonogramu", "Wybierz lek.", "Usuwanie konta"]) expect(source).not.toContain(text);
    }
  });

  it("use the shared page rhythm", () => {
    for (const source of [profile, taper]) {
      expect(source).toMatch(/<main class="@container mx-auto flex w-full max-w-\[720px\] flex-col gap-5/);
    }
  });
});
