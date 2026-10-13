// Protein goal rule. Sourced from published guidance; NOT reviewed by a dietitian.
// This is the only place to change the rule or its sources.
// Details and known limits: context/foundation/protein-rule-sources.md
// The guard below (PROTEIN_GUARD) follows "Decisions for S-12 and S-13" in that file;
// its thresholds are decisions, not clinician-reviewed findings.

export const PROTEIN_RULE = Object.freeze({
  gramsPerKg: 1.2,
  source: Object.freeze({
    label: "Wspólne stanowisko ACLM, ASN, OMA i TOS, Am J Clin Nutr 2025",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12264624/",
  }),
  referenceIntake: Object.freeze({
    gramsPerKg: 0.83,
    source: Object.freeze({
      label: "Polska norma RDA dla dorosłych, NIZP PZH-PIB",
      url: "https://www.pzh.gov.pl/bialko/",
    }),
  }),
});

export function proteinGoalForWeight(weightKg: number): number {
  return Math.round(weightKg * PROTEIN_RULE.gramsPerKg);
}

// Guard thresholds are decisions, not clinician-reviewed findings.
// See context/foundation/protein-rule-sources.md, "Decisions for S-12 and S-13".
export const PROTEIN_GUARD = Object.freeze({
  minWeightKg: 50,
  maxGramsPerKg: 2.0,
  lowWeightMessage:
    "Nie pokazujemy celu białkowego ani propozycji posiłków opartych na białku przy masie ciała poniżej 50 kg. Porozmawiaj z lekarzem lub dietetykiem o tym, ile białka jest dla Ciebie odpowiednie.",
  capNote: "Ten cel jest ograniczony do 2,0 g białka na kg Twojej masy ciała.",
});

// Notes rendered under the protein goal. Required disclaimer wording, pinned in protein.test.ts.
export const PROTEIN_CARD_NOTES = Object.freeze({
  adjustedWeight:
    "Źródła opierają ten cel na skorygowanej masie ciała osób z otyłością; ta aplikacja używa Twojej rzeczywistej masy ciała.",
  notReviewed: "To ogólne wskazówki z opublikowanych źródeł. Nie zostały zweryfikowane przez dietetyka.",
});

// Decision 3: a consent-based yes/no setting, no diagnosis stored. When on, the goal is withheld.
export const PROTEIN_OPT_OUT = Object.freeze({
  settingLabel: "Mój lekarz zalecił inne spożycie białka (na przykład z powodu choroby nerek)",
  consentStatement:
    "Przechowujemy tę odpowiedź wyłącznie po to, aby ukryć cel białkowy. Możesz ją zmienić w dowolnym momencie.",
  doctorAdvisedMessage:
    "Z Twojej odpowiedzi wynika, że lekarz zalecił inne spożycie białka, więc nie pokazujemy celu białkowego ani propozycji posiłków opartych na białku. Postępuj zgodnie z zaleceniami lekarza lub dietetyka dotyczącymi tego, ile białka jest dla Ciebie odpowiednie.",
});

export type ProteinWithheldReason = "low_weight" | "doctor_advised";

export type ProteinTarget =
  | { kind: "goal"; grams: number; capped: boolean }
  | { kind: "withheld"; reason: ProteinWithheldReason; message: string };

export function proteinTargetForWeight(weightKg: number, gramsPerKg: number = PROTEIN_RULE.gramsPerKg): ProteinTarget {
  if (weightKg < PROTEIN_GUARD.minWeightKg) {
    return { kind: "withheld", reason: "low_weight", message: PROTEIN_GUARD.lowWeightMessage };
  }
  const unguarded = Math.round(weightKg * gramsPerKg);
  // floor, not round: rounding up could exceed the bound for one-decimal weights
  const bound = Math.floor(weightKg * PROTEIN_GUARD.maxGramsPerKg);
  return { kind: "goal", grams: Math.min(unguarded, bound), capped: bound < unguarded };
}

// The opt-out wins over the low-weight guard; otherwise the S-12 guard applies unchanged.
export function proteinTargetForProfile(
  input: { weightKg: number; doctorAdvisedDifferentProtein: boolean },
  gramsPerKg: number = PROTEIN_RULE.gramsPerKg,
): ProteinTarget {
  if (input.doctorAdvisedDifferentProtein) {
    return { kind: "withheld", reason: "doctor_advised", message: PROTEIN_OPT_OUT.doctorAdvisedMessage };
  }
  return proteinTargetForWeight(input.weightKg, gramsPerKg);
}

// Basis line under the goal. With a log weight it names the entry date (and the year when it is not the current one).
export function proteinBasisText(weightKg: number, entryDate: string | null, todayIso: string): string {
  const base = `${PROTEIN_RULE.gramsPerKg.toLocaleString("pl-PL")} g białka na kg Twojej masy ciała (${weightKg.toLocaleString("pl-PL")} kg`;
  if (entryDate === null) return `${base}).`;
  const sameYear = entryDate.slice(0, 4) === todayIso.slice(0, 4);
  const date = new Date(Date.parse(entryDate)).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
  return `${base}, wpis z ${date}).`;
}
