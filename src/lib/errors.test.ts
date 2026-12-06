import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { DOSE_HISTORY_LIMIT } from "@/lib/services/doses";
import { ACTIVE_SHARE_LIST_LIMIT } from "@/lib/services/summary-share";
import { WEIGHT_HISTORY_LIMIT } from "@/lib/services/weights";
import {
  DASHBOARD_COPY,
  DOSE_DELETE_COPY,
  DOSE_EDIT_COPY,
  DOSE_HISTORY_COPY,
  DOSE_NAUSEA_COPY,
  ERROR_MESSAGES,
  LOAD_FAILED_MESSAGE,
  SHARE_COPY,
  SUCCESS_MESSAGES,
  TIMELINE_COPY,
  authErrorCode,
  doseSaveErrorCode,
  errorMessage,
  nauseaCountLabel,
  passwordCharsMissing,
  successMessage,
  timelineSinceNote,
  validationErrorCode,
  WEIGHT_CHART_COPY,
  WEIGHT_LOG_COPY,
  weightChartCaption,
  weightSaveErrorCode,
} from "./errors";

describe("ERROR_MESSAGES", () => {
  it("pins the Polish wording", () => {
    expect(ERROR_MESSAGES).toEqual({
      invalid_credentials: "Nieprawidłowy adres e-mail lub hasło.",
      email_taken: "Konto z tym adresem e-mail już istnieje.",
      weak_password: "Hasło musi mieć co najmniej 6 znaków.",
      invalid_email: "Podaj prawidłowy adres e-mail.",
      check_credentials: "Sprawdź adres e-mail i hasło.",
      rate_limited: "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.",
      email_not_confirmed: "Potwierdź adres e-mail, zanim się zalogujesz.",
      signup_disabled: "Rejestracja jest obecnie wyłączona.",
      service_unavailable: "Usługa jest chwilowo niedostępna. Spróbuj ponownie później.",
      not_signed_in: "Zaloguj się, aby kontynuować.",
      save_failed: "Nie udało się zapisać zmian. Spróbuj ponownie.",
      export_failed: "Nie udało się przygotować pliku CSV. Spróbuj ponownie.",
      dose_duplicate: "Dawka tego leku z tą datą jest już zapisana.",
      dose_delete_failed: "Nie udało się usunąć wpisu. Spróbuj ponownie.",
      account_delete_failed: "Nie udało się usunąć konta. Spróbuj ponownie.",
      confirm_delete: "Wpisz DELETE, aby potwierdzić.",
      drug_required: "Wybierz lek.",
      date_invalid: "Podaj prawidłową datę.",
      date_in_future: "Data dawki nie może być w przyszłości.",
      dose_invalid: "Nieprawidłowy wpis dawki.",
      weight_date_in_future: "Data pomiaru nie może być w przyszłości.",
      weight_duplicate: "Pomiar z tą datą jest już zapisany.",
      weight_invalid: "Nieprawidłowy wpis wagi.",
      weight_delete_failed: "Nie udało się usunąć pomiaru. Spróbuj ponownie.",
      weight_required: "Podaj swoją wagę.",
      weight_format: "Podaj liczbę z co najwyżej jedną cyfrą po przecinku.",
      weight_range: "Podaj wartość od 30 do 300 kg.",
      nausea_invalid: "Nieprawidłowy wpis nudności.",
      nausea_save_failed: "Nie udało się zapisać nudności. Spróbuj ponownie.",
      share_consent_required: "Zaznacz zgodę na udostępnienie podsumowania, aby utworzyć link.",
      share_lifetime_invalid: "Wybierz, na ile dni link ma być ważny.",
      share_failed: "Nie udało się utworzyć linku. Spróbuj ponownie.",
      share_invalid: "Nie wybrano linku do zakończenia.",
      share_not_active: "Ten link nie jest już aktywny.",
      share_revoke_failed: "Nie udało się zakończyć linku. Spróbuj ponownie.",
      email_required: "Podaj adres e-mail.",
      password_required: "Podaj hasło.",
      password_confirm_required: "Powtórz hasło.",
      passwords_mismatch: "Hasła nie są takie same.",
      invalid_input: "Nieprawidłowe dane. Sprawdź formularz i spróbuj ponownie.",
      unexpected: "Coś poszło nie tak. Spróbuj ponownie.",
    });
  });

  it("has non-empty values that differ from their keys", () => {
    for (const [key, value] of Object.entries(ERROR_MESSAGES)) {
      expect(value).not.toBe("");
      expect(value).not.toBe(key);
    }
  });
});

describe("errorMessage", () => {
  it("returns null for a missing or empty value", () => {
    expect(errorMessage(null)).toBeNull();
    expect(errorMessage(undefined)).toBeNull();
    expect(errorMessage("")).toBeNull();
  });

  it("returns the text of a known code", () => {
    expect(errorMessage("invalid_credentials")).toBe(ERROR_MESSAGES.invalid_credentials);
  });

  it("falls back for unknown and raw English values", () => {
    expect(errorMessage("Invalid login credentials")).toBe(ERROR_MESSAGES.unexpected);
    expect(errorMessage("<script>")).toBe(ERROR_MESSAGES.unexpected);
  });

  it("falls back for prototype keys", () => {
    expect(errorMessage("constructor")).toBe(ERROR_MESSAGES.unexpected);
    expect(errorMessage("toString")).toBe(ERROR_MESSAGES.unexpected);
  });
});

describe("authErrorCode", () => {
  it.each([
    ["invalid_credentials", "invalid_credentials"],
    ["user_already_exists", "email_taken"],
    ["email_exists", "email_taken"],
    ["weak_password", "weak_password"],
    ["email_address_invalid", "invalid_email"],
    ["validation_failed", "check_credentials"],
    ["over_request_rate_limit", "rate_limited"],
    ["over_email_send_rate_limit", "rate_limited"],
    ["email_not_confirmed", "email_not_confirmed"],
    ["signup_disabled", "signup_disabled"],
  ])("maps %s to %s", (code, expected) => {
    expect(authErrorCode({ code })).toBe(expected);
  });

  it("falls back for unknown, missing and null", () => {
    expect(authErrorCode({ code: "something_new" })).toBe("unexpected");
    expect(authErrorCode({ code: "constructor" })).toBe("unexpected");
    expect(authErrorCode({})).toBe("unexpected");
    expect(authErrorCode(null)).toBe("unexpected");
  });
});

describe("validationErrorCode", () => {
  it("passes a known code through", () => {
    expect(validationErrorCode({ issues: [{ message: "date_in_future" }] })).toBe("date_in_future");
  });

  it("maps a zod default English message to invalid_input", () => {
    expect(validationErrorCode({ issues: [{ message: "Too small: expected number to be >=30" }] })).toBe(
      "invalid_input",
    );
  });

  it("descends into invalid_union causes", () => {
    const issue = {
      message: "Invalid input",
      errors: [[{ message: 'Invalid input: expected ""' }], [{ message: "weight_range" }]],
    };
    expect(validationErrorCode({ issues: [issue] })).toBe("weight_range");
  });

  it("falls back when there are no issues", () => {
    expect(validationErrorCode({ issues: [] })).toBe("invalid_input");
  });
});

describe("passwordCharsMissing", () => {
  it("uses the genitive forms", () => {
    expect(passwordCharsMissing(1)).toBe("Brakuje jeszcze 1 znaku");
    expect(passwordCharsMissing(2)).toBe("Brakuje jeszcze 2 znaków");
    expect(passwordCharsMissing(5)).toBe("Brakuje jeszcze 5 znaków");
  });
});

describe("API routes and pages", () => {
  const apiDir = join(__dirname, "../pages/api");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });
  const routes = walk(apiDir).filter((f) => f.endsWith(".ts"));
  const redirects = routes.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/context\.redirect\(([\s\S]*?)\);/g)].map((m) => ({
      file: relative(apiDir, file),
      call: m[1],
    })),
  );

  it("scans the route files", () => {
    expect(routes.length).toBeGreaterThanOrEqual(7);
    expect(redirects.length).toBeGreaterThan(15);
  });

  it("never passes raw error text or a hard-coded literal to a redirect", () => {
    const bad = redirects.filter(
      ({ call }) =>
        call.includes("error.message") || call.includes("issues[0]?.message") || call.includes('encodeURIComponent("'),
    );
    expect(bad).toEqual([]);
  });

  it.each(["auth/signin", "auth/signup", "dashboard", "profile"])(
    "page %s resolves errors through errorMessage",
    (page) => {
      const source = readFileSync(join(__dirname, `../pages/${page}.astro`), "utf8");
      expect(source).toContain("errorMessage");
    },
  );
});

describe("catalogue numbers match the validation rules", () => {
  const read = (path: string) => readFileSync(join(__dirname, "../..", path), "utf8");

  it("weak_password matches the sign-up form and Supabase minimum", () => {
    expect(read("src/components/auth/SignUpForm.tsx")).toContain("const MIN_PASSWORD_LENGTH = 6;");
    expect(read("supabase/config.toml")).toMatch(/^minimum_password_length = 6$/m);
    expect(ERROR_MESSAGES.weak_password).toContain("6 znaków");
  });

  it("weight_range matches the profile form and API bounds", () => {
    const form = read("src/components/profile/ProfileForm.tsx");
    expect(form).toContain("const MIN_WEIGHT = 30;");
    expect(form).toContain("const MAX_WEIGHT = 300;");
    expect(read("src/lib/services/weights.ts")).toContain('.min(30, "weight_range").max(300, "weight_range")');
    expect(ERROR_MESSAGES.weight_range).toContain("od 30 do 300 kg");
  });
});

describe("doseSaveErrorCode", () => {
  it("maps a unique violation to dose_duplicate", () => {
    expect(doseSaveErrorCode({ code: "23505" })).toBe("dose_duplicate");
  });

  it("falls back to save_failed for other, missing or null errors", () => {
    expect(doseSaveErrorCode({ code: "42501" })).toBe("save_failed");
    expect(doseSaveErrorCode({})).toBe("save_failed");
    expect(doseSaveErrorCode(null)).toBe("save_failed");
  });
});

describe("success messages and dose edit copy", () => {
  it("pins the Polish wording", () => {
    expect(SUCCESS_MESSAGES).toEqual({
      "1": "Zapisano.",
      dose_updated: "Zapisano zmiany w dawce.",
      dose_deleted: "Usunięto dawkę.",
      weight_saved: "Zapisano pomiar.",
      weight_updated: "Zapisano zmiany w pomiarze.",
      weight_deleted: "Usunięto pomiar.",
      nausea_saved: "Zapisano nudności na dziś.",
      nausea_cleared: "Usunięto nudności z dzisiaj.",
      share_revoked: "Link został zakończony. Przestał działać.",
    });
    expect(DOSE_EDIT_COPY).toEqual({ toggle: "Popraw tę dawkę", submit: "Zapisz zmiany" });
    expect(DOSE_DELETE_COPY).toEqual({ toggle: "Usuń", confirm: "Usuń dawkę" });
  });

  it("pins the dose history wording and its cap", () => {
    expect(DOSE_HISTORY_COPY).toEqual({
      heading: "Historia dawek",
      empty: "Nie masz jeszcze zapisanych dawek.",
      truncated: "Pokazujemy 52 najnowsze dawki.",
    });
    expect(DOSE_HISTORY_COPY.truncated).toContain(String(DOSE_HISTORY_LIMIT));
  });

  it("successMessage returns the text of a known code", () => {
    expect(successMessage("1")).toBe("Zapisano.");
    expect(successMessage("dose_updated")).toBe("Zapisano zmiany w dawce.");
  });

  it("successMessage returns null for unknown, prototype, null and empty values", () => {
    expect(successMessage("<script>")).toBeNull();
    expect(successMessage("constructor")).toBeNull();
    expect(successMessage(null)).toBeNull();
    expect(successMessage(undefined)).toBeNull();
    expect(successMessage("")).toBeNull();
  });
});

describe("share copy", () => {
  it("says the link can be ended earlier, never that it cannot", () => {
    expect(SHARE_COPY.explanation).not.toContain("nie można zakończyć");
    expect(SHARE_COPY.explanation).toContain("Link możesz zakończyć wcześniej na tej stronie.");
    expect(SHARE_COPY.explanation).toContain("po jego zakończeniu przez Ciebie");
    expect(SHARE_COPY.consent).toContain("do czasu jego wygaśnięcia albo zakończenia.");
  });

  it("pins the active-link list and end-link wording", () => {
    expect({
      activeHeading: SHARE_COPY.activeHeading,
      activeEmpty: SHARE_COPY.activeEmpty,
      activeTruncated: SHARE_COPY.activeTruncated,
      activeFailed: SHARE_COPY.activeFailed,
      createdLabel: SHARE_COPY.createdLabel,
      lifetimeLabel: SHARE_COPY.lifetimeLabel,
      revokeToggle: SHARE_COPY.revokeToggle,
      revokeConfirm: SHARE_COPY.revokeConfirm,
      revokeNote: SHARE_COPY.revokeNote,
    }).toEqual({
      activeHeading: "Aktywne linki",
      activeEmpty: "Nie masz aktywnych linków.",
      activeTruncated: "Pokazujemy 20 najnowszych linków.",
      activeFailed: "Nie udało się wczytać aktywnych linków.",
      createdLabel: "Utworzono",
      lifetimeLabel: "Ważność",
      revokeToggle: "Zakończ link",
      revokeConfirm: "Zakończ link z dnia",
      revokeNote: "Link przestanie działać od razu. Tego nie można cofnąć.",
    });
  });

  it("pins the busy label of the create button (three ASCII dots, native-speaker read pending)", () => {
    expect(SHARE_COPY.submit).toBe("Utwórz link");
    expect(SHARE_COPY.creating).toBe("Tworzenie linku...");
  });

  // Native-speaker read of these three new strings is pending (S-50).
  it("pins the copy-link button wording", () => {
    expect({
      copyLink: SHARE_COPY.copyLink,
      copied: SHARE_COPY.copied,
      copiedStatus: SHARE_COPY.copiedStatus,
    }).toEqual({
      copyLink: "Kopiuj link",
      copied: "Skopiowano",
      copiedStatus: "Link skopiowany do schowka.",
    });
  });

  it("keeps the truncation note in step with the list cap", () => {
    expect(SHARE_COPY.activeTruncated).toContain(String(ACTIVE_SHARE_LIST_LIMIT));
  });
});

describe("weightSaveErrorCode", () => {
  it("maps a unique violation to weight_duplicate", () => {
    expect(weightSaveErrorCode({ code: "23505" })).toBe("weight_duplicate");
  });

  it("falls back to save_failed for other, missing or null errors", () => {
    expect(weightSaveErrorCode({ code: "42501" })).toBe("save_failed");
    expect(weightSaveErrorCode({})).toBe("save_failed");
    expect(weightSaveErrorCode(null)).toBe("save_failed");
  });
});

describe("weight log copy", () => {
  it("pins the Polish wording and its cap", () => {
    expect(WEIGHT_LOG_COPY).toEqual({
      heading: "Dziennik wagi",
      empty: "Nie masz jeszcze zapisanych pomiarów.",
      first: "pierwszy wpis",
      change: "Zmiana",
      truncated: "Pokazujemy 90 najnowszych pomiarów.",
      submit: "Zapisz pomiar",
      edit: "Popraw ten pomiar",
      editSubmit: "Zapisz zmiany",
      delete: "Usuń",
      deleteConfirm: "Usuń pomiar",
    });
    expect(WEIGHT_LOG_COPY.truncated).toContain(String(WEIGHT_HISTORY_LIMIT));
  });

  it("resolves the new codes through the catalogue", () => {
    expect(errorMessage("weight_duplicate")).toBe(ERROR_MESSAGES.weight_duplicate);
    expect(errorMessage("weight_date_in_future")).toBe(ERROR_MESSAGES.weight_date_in_future);
    expect(successMessage("weight_saved")).toBe("Zapisano pomiar.");
    expect(successMessage("weight_deleted")).toBe("Usunięto pomiar.");
    expect(successMessage("nausea_saved")).toBe("Zapisano nudności na dziś.");
    expect(successMessage("nausea_cleared")).toBe("Usunięto nudności z dzisiaj.");
    expect(errorMessage("nausea_invalid")).toBe(ERROR_MESSAGES.nausea_invalid);
    expect(errorMessage("nausea_save_failed")).toBe(ERROR_MESSAGES.nausea_save_failed);
  });
});

describe("weight chart copy", () => {
  it("pins the Polish wording", () => {
    expect(WEIGHT_CHART_COPY).toEqual({
      heading: "Waga w czasie",
      tooFew: "Wykres pojawi się, gdy zapiszesz co najmniej dwa pomiary.",
      first: "Pierwszy pomiar",
      last: "Ostatni pomiar",
      count: "Liczba pomiarów na wykresie",
    });
  });

  it("pins the caption with pl-PL decimals and long dates", () => {
    expect(weightChartCaption({ value: 82.5, date: "2026-09-01" }, { value: 79, date: "2026-10-12" }, 12)).toBe(
      "Pierwszy pomiar: 82,5 kg (1 września 2026). Ostatni pomiar: 79 kg (12 października 2026). Liczba pomiarów na wykresie: 12.",
    );
  });
});

describe("nauseaCountLabel", () => {
  it.each([
    [1, "Nudności: 1 dzień po dawce"],
    [2, "Nudności: 2 dni po dawce"],
    [5, "Nudności: 5 dni po dawce"],
    [12, "Nudności: 12 dni po dawce"],
    [22, "Nudności: 22 dni po dawce"],
  ])("formats %i", (n, label) => {
    expect(nauseaCountLabel(n)).toBe(label);
  });

  it("pins the none text", () => {
    expect(DOSE_NAUSEA_COPY.none).toBe("Brak zapisanych nudności po dawce");
  });
});

describe("dashboard copy", () => {
  it("pins the Polish wording", () => {
    expect(DASHBOARD_COPY).toEqual({
      loadFailed: "Nie udało się wczytać części danych. Odśwież stronę.",
    });
  });
});

describe("load-failed message", () => {
  it("pins the shared Polish wording", () => {
    expect(LOAD_FAILED_MESSAGE).toBe("Nie udało się wczytać części danych. Odśwież stronę.");
  });
});

describe("timeline copy", () => {
  it("pins the Polish wording", () => {
    expect(TIMELINE_COPY).toEqual({
      heading: "Oś czasu",
      listHeading: "Wpisy dzień po dniu",
      empty: "Nie masz jeszcze żadnych wpisów.",
      failed: "Nie udało się wczytać osi czasu.",
      dose: "Dawka",
      weight: "Waga",
      nausea: "Dzień z nudnościami",
    });
  });

  it("formats the since note", () => {
    expect(timelineSinceNote("2026-09-23")).toBe("Pokazujemy wpisy od 23 września 2026.");
  });
});
