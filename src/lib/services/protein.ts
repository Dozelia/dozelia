// Protein goal rule. Sourced from published guidance; NOT reviewed by a dietitian.
// This is the only place to change the rule or its sources.
// Details and known limits: context/foundation/protein-rule-sources.md
// The guard below (PROTEIN_GUARD) follows "Decisions for S-12 and S-13" in that file;
// its thresholds are decisions, not clinician-reviewed findings.

export const PROTEIN_RULE = Object.freeze({
  gramsPerKg: 1.2,
  source: Object.freeze({
    label: "Joint advisory of ACLM, ASN, OMA and TOS, Am J Clin Nutr 2025",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12264624/",
  }),
  referenceIntake: Object.freeze({
    gramsPerKg: 0.83,
    source: Object.freeze({
      label: "Polish adult RDA, NIZP PZH-PIB",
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
    "We do not show a protein goal or protein-based meal suggestions for a body weight below 50 kg. Please talk to your doctor or dietitian about how much protein is right for you.",
  capNote: "This goal is capped at 2.0 g of protein per kg of your body weight.",
});

// Decision 3: a consent-based yes/no setting, no diagnosis stored. When on, the goal is withheld.
export const PROTEIN_OPT_OUT = Object.freeze({
  settingLabel: "My doctor has advised a different protein intake (for example because of kidney disease)",
  consentStatement: "We store this answer only to hide the protein goal. You can change it at any time.",
  doctorAdvisedMessage:
    "You told us your doctor has advised a different protein intake, so we do not show a protein goal or protein-based meal suggestions. Please follow the advice of your doctor or dietitian about how much protein is right for you.",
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
