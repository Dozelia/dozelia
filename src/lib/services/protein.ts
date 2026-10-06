// Protein goal rule. Sourced from published guidance; NOT reviewed by a dietitian.
// This is the only place to change the rule or its sources.
// Details and known limits: context/foundation/protein-rule-sources.md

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
