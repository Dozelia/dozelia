import { describe, expect, it } from "vitest";
import { APP_NAV, SHELL_COPY, isCurrentPath } from "./navigation";

const currentFor = (pathname: string) =>
  APP_NAV.filter((item) => isCurrentPath(pathname, item.href)).map((i) => i.href);

describe("APP_NAV", () => {
  it("labels every destination with its page title", () => {
    expect(APP_NAV.map((item) => item.label)).toEqual([
      "Panel",
      "Dziennik wagi",
      "Oś czasu",
      "Podsumowanie dla lekarza",
      "Profil",
      "Plan zakończenia terapii",
    ]);
  });

  it("puts the first four destinations in the bottom bar", () => {
    expect(APP_NAV.filter((item) => item.tab).map((item) => item.href)).toEqual([
      "/dashboard",
      "/weight",
      "/timeline",
      "/summary",
    ]);
    expect(APP_NAV.filter((item) => !item.tab).map((item) => item.href)).toEqual(["/profile", "/taper"]);
  });

  it("pins the shell wording", () => {
    expect(SHELL_COPY).toEqual({ menu: "Menu", navLabel: "Główna nawigacja" });
  });
});

describe("isCurrentPath", () => {
  it("marks the summary for /summary and its sub-page /summary/share", () => {
    expect(currentFor("/summary")).toEqual(["/summary"]);
    expect(currentFor("/summary/share")).toEqual(["/summary"]);
  });

  it("does not match a prefix look-alike", () => {
    expect(currentFor("/summaryx")).toEqual([]);
  });

  it("marks only Panel on /dashboard", () => {
    expect(currentFor("/dashboard")).toEqual(["/dashboard"]);
  });

  it("marks nothing on the root", () => {
    expect(currentFor("/")).toEqual([]);
  });
});
