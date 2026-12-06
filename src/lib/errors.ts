import { formatDoseDate } from "@/lib/services/doses";
import { formatWeightKg } from "@/lib/services/weights";

export const ERROR_MESSAGES = {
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
} as const;

export const SUCCESS_MESSAGES = {
  "1": "Zapisano.",
  dose_updated: "Zapisano zmiany w dawce.",
  dose_deleted: "Usunięto dawkę.",
  weight_saved: "Zapisano pomiar.",
  weight_updated: "Zapisano zmiany w pomiarze.",
  weight_deleted: "Usunięto pomiar.",
  nausea_saved: "Zapisano nudności na dziś.",
  nausea_cleared: "Usunięto nudności z dzisiaj.",
  share_revoked: "Link został zakończony. Przestał działać.",
} as const;

export const DOSE_EDIT_COPY = {
  toggle: "Popraw tę dawkę",
  submit: "Zapisz zmiany",
} as const;

export const DOSE_DELETE_COPY = {
  toggle: "Usuń",
  confirm: "Usuń dawkę",
} as const;

export const DOSE_HISTORY_COPY = {
  heading: "Historia dawek",
  empty: "Nie masz jeszcze zapisanych dawek.",
  truncated: "Pokazujemy 52 najnowsze dawki.",
} as const;

export const DOSE_NAUSEA_COPY = {
  none: "Brak zapisanych nudności po dawce",
} as const;

// Polish plural: 1 dzień; 2-4 (not 12-14) dni; everything else dni.
export function nauseaCountLabel(n: number): string {
  const noun = n === 1 ? "dzień" : "dni";
  return `Nudności: ${n} ${noun} po dawce`;
}

export const WEIGHT_LOG_COPY = {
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
} as const;

export const WEIGHT_CHART_COPY = {
  heading: "Waga w czasie",
  tooFew: "Wykres pojawi się, gdy zapiszesz co najmniej dwa pomiary.",
  first: "Pierwszy pomiar",
  last: "Ostatni pomiar",
  count: "Liczba pomiarów na wykresie",
} as const;

export function weightChartCaption(
  first: { value: number; date: string },
  last: { value: number; date: string },
  count: number,
): string {
  const part = (label: string, point: { value: number; date: string }) =>
    `${label}: ${formatWeightKg(point.value)} (${formatDoseDate(point.date)}).`;
  return `${part(WEIGHT_CHART_COPY.first, first)} ${part(WEIGHT_CHART_COPY.last, last)} ${WEIGHT_CHART_COPY.count}: ${count}.`;
}

export const SUMMARY_COPY = {
  heading: "Podsumowanie dla lekarza",
  generatedOn: "Wygenerowano",
  print: "Drukuj",
  download: "Pobierz CSV",
  dosesEmpty: "Nie masz jeszcze zapisanych dawek.",
  dosesFailed: "Nie udało się wczytać dawek.",
  weightsHeading: "Pomiary wagi",
  weightsEmpty: "Nie masz jeszcze zapisanych pomiarów.",
  weightsFailed: "Nie udało się wczytać pomiarów wagi.",
  nauseaHeading: "Dni z nudnościami",
  nauseaEmpty: "Nie masz zapisanych dni z nudnościami.",
  nauseaFailed: "Nie udało się wczytać dni z nudnościami.",
  nauseaTruncated: "Pokazujemy 90 najnowszych dni.",
} as const;

// Owner side of the share link (card on /summary and the created-link page).
export const SHARE_COPY = {
  heading: "Udostępnij lekarzowi",
  explanation:
    "Możesz utworzyć link do tego podsumowania, który lekarz otworzy bez konta. Lekarz zobaczy dawki, pomiary wagi i dni z nudnościami oraz datę ważności linku, także wpisy dodane już po utworzeniu linku. Nie zobaczy Twojego imienia, adresu e-mail ani innych danych konta. Każdy, kto ma link, może otworzyć podsumowanie do końca jego ważności. Link możesz zakończyć wcześniej na tej stronie. Przestaje działać po upływie wybranego czasu, po jego zakończeniu przez Ciebie albo po usunięciu konta.",
  lifetimeLegend: "Jak długo link ma być ważny",
  lifetimeOptions: { "1": "1 dzień", "7": "7 dni", "14": "14 dni" },
  consent:
    "Zgadzam się na udostępnienie mojego podsumowania, także wpisów dodanych później, każdemu, kto otworzy link, do czasu jego wygaśnięcia albo zakończenia.",
  submit: "Utwórz link",
  creating: "Tworzenie linku...",
  createdHeading: "Link dla lekarza jest gotowy",
  linkLabel: "Link do podsumowania",
  expiryLabel: "Link działa do",
  onceNote: "Link wyświetlamy tylko raz. Skopiuj go teraz, bo później nie będzie można go odczytać.",
  copyLink: "Kopiuj link",
  copied: "Skopiowano",
  copiedStatus: "Link skopiowany do schowka.",
  back: "Wróć do podsumowania",
  activeHeading: "Aktywne linki",
  activeEmpty: "Nie masz aktywnych linków.",
  activeTruncated: "Pokazujemy 20 najnowszych linków.",
  activeFailed: "Nie udało się wczytać aktywnych linków.",
  createdLabel: "Utworzono",
  lifetimeLabel: "Ważność",
  revokeToggle: "Zakończ link",
  revokeConfirm: "Zakończ link z dnia",
  revokeNote: "Link przestanie działać od razu. Tego nie można cofnąć.",
} as const;

// Doctor side: the public page opened from a share link. Facts only, no name or account data.
export const SHARED_SUMMARY_COPY = {
  heading: "Podsumowanie terapii pacjenta",
  expiryLabel: "Link ważny do",
  dosesEmpty: "Brak zapisanych dawek.",
  weightsEmpty: "Brak zapisanych pomiarów wagi.",
  nauseaEmpty: "Brak zapisanych dni z nudnościami.",
  notFoundHeading: "Nie znaleziono podsumowania",
  notFoundBody: "Ten link jest nieprawidłowy albo przestał być ważny.",
  rateLimitedHeading: "Zbyt wiele zapytań",
  rateLimitedBody: "Odczekaj minutę i otwórz link ponownie.",
  unavailableBody: "Usługa jest chwilowo niedostępna. Spróbuj ponownie później.",
} as const;

// Column names and kind values of the summary CSV; the file is read by a Polish doctor.
export const SUMMARY_CSV_COPY = {
  header: ["rodzaj", "data", "lek", "waga_kg"],
  dose: "dawka",
  weight: "waga",
  nausea: "nudności",
} as const;

/** Polish text for a success code from the query string; null for missing or unknown codes, never the input. */
export function successMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return Object.hasOwn(SUCCESS_MESSAGES, code) ? SUCCESS_MESSAGES[code as keyof typeof SUCCESS_MESSAGES] : null;
}

export type ErrorCode = keyof typeof ERROR_MESSAGES;

function isErrorCode(value: string): value is ErrorCode {
  return Object.hasOwn(ERROR_MESSAGES, value);
}

/** Polish text for a code from the query string; never returns the input itself. */
export function errorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return isErrorCode(code) ? ERROR_MESSAGES[code] : ERROR_MESSAGES.unexpected;
}

const AUTH_CODES: Record<string, ErrorCode> = {
  invalid_credentials: "invalid_credentials",
  user_already_exists: "email_taken",
  email_exists: "email_taken",
  weak_password: "weak_password",
  email_address_invalid: "invalid_email",
  validation_failed: "check_credentials",
  over_request_rate_limit: "rate_limited",
  over_email_send_rate_limit: "rate_limited",
  email_not_confirmed: "email_not_confirmed",
  signup_disabled: "signup_disabled",
};

export function authErrorCode(error: { code?: string } | null | undefined): ErrorCode {
  const code = error?.code;
  return code && Object.hasOwn(AUTH_CODES, code) ? AUTH_CODES[code] : "unexpected";
}

interface IssueLike {
  message?: string;
  errors?: IssueLike[][];
}

function firstKnownCode(issues: IssueLike[]): ErrorCode | null {
  for (const issue of issues) {
    if (issue.message && isErrorCode(issue.message)) return issue.message;
    for (const nested of issue.errors ?? []) {
      const found = firstKnownCode(nested);
      if (found) return found;
    }
  }
  return null;
}

/** Catalogue code for a zod failure: the first issue's code (also inside invalid_union), else `invalid_input`. */
export function validationErrorCode(error: { issues: IssueLike[] }): ErrorCode {
  const first = error.issues.at(0);
  if (first?.message && isErrorCode(first.message)) return first.message;
  return firstKnownCode(error.issues) ?? "invalid_input";
}

export function passwordCharsMissing(n: number): string {
  return n === 1 ? "Brakuje jeszcze 1 znaku" : `Brakuje jeszcze ${n} znaków`;
}

export function doseSaveErrorCode(error: { code?: string } | null | undefined): ErrorCode {
  return error?.code === "23505" ? "dose_duplicate" : "save_failed";
}

export function weightSaveErrorCode(error: { code?: string } | null | undefined): ErrorCode {
  return error?.code === "23505" ? "weight_duplicate" : "save_failed";
}

export const TIMELINE_COPY = {
  heading: "Oś czasu",
  listHeading: "Wpisy dzień po dniu",
  empty: "Nie masz jeszcze żadnych wpisów.",
  failed: "Nie udało się wczytać osi czasu.",
  dose: "Dawka",
  weight: "Waga",
  nausea: "Dzień z nudnościami",
} as const;

export function timelineSinceNote(dateIso: string): string {
  return `Pokazujemy wpisy od ${formatDoseDate(dateIso)}.`;
}

// Shown once on a page (dashboard, /weight, /profile) when a read behind it failed; the failure itself is logged
// by that page's loader.
export const LOAD_FAILED_MESSAGE = "Nie udało się wczytać części danych. Odśwież stronę.";

export const DASHBOARD_COPY = {
  loadFailed: LOAD_FAILED_MESSAGE,
} as const;
