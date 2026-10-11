import React, { useState } from "react";
import { Scale, Target, Save } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { Checkbox } from "@/components/ui/checkbox";
import { ERROR_MESSAGES } from "@/lib/errors";
import { PROTEIN_OPT_OUT } from "@/lib/services/protein";
import type { DietaryExclusion } from "@/types";

const WEIGHT_PATTERN = /^\d{1,3}(\.\d)?$/;
const MIN_WEIGHT = 30;
const MAX_WEIGHT = 300;

const DIETARY_EXCLUSION_OPTIONS: { value: DietaryExclusion; label: string }[] = [
  { value: "lactose_intolerance", label: "Nietolerancja laktozy" },
  { value: "vegetarian", label: "Dieta wegetariańska" },
  { value: "vegan", label: "Dieta wegańska" },
  { value: "gluten_free", label: "Dieta bezglutenowa" },
];

interface Props {
  weight: number | null;
  goalWeight: number | null;
  dietaryExclusions: string[];
  doctorAdvisedDifferentProtein: boolean;
  success?: boolean;
  error?: string | null;
}

function validateWeight(value: string, required: boolean) {
  if (!value.trim()) {
    return required ? ERROR_MESSAGES.weight_required : undefined;
  }
  if (!WEIGHT_PATTERN.test(value)) {
    return ERROR_MESSAGES.weight_format;
  }
  const numeric = Number(value);
  if (numeric < MIN_WEIGHT || numeric > MAX_WEIGHT) {
    return ERROR_MESSAGES.weight_range;
  }
  return undefined;
}

export default function ProfileForm({
  weight,
  goalWeight,
  dietaryExclusions,
  doctorAdvisedDifferentProtein,
  success,
  error,
}: Props) {
  const [weightValue, setWeightValue] = useState(weight != null ? String(weight) : "");
  const [goalWeightValue, setGoalWeightValue] = useState(goalWeight != null ? String(goalWeight) : "");
  const [selectedExclusions, setSelectedExclusions] = useState<Set<string>>(new Set(dietaryExclusions));
  const [doctorAdvised, setDoctorAdvised] = useState(doctorAdvisedDifferentProtein);
  const [errors, setErrors] = useState<{ weight?: string; goal_weight?: string }>({});

  function toggleExclusion(value: string, checked: boolean) {
    setSelectedExclusions((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(value);
      } else {
        next.delete(value);
      }
      return next;
    });
  }

  function validate() {
    const next: typeof errors = {
      weight: validateWeight(weightValue, true),
      goal_weight: validateWeight(goalWeightValue, false),
    };
    setErrors(next);
    return !next.weight && !next.goal_weight;
  }

  function clearError(field: keyof typeof errors) {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    if (!validate()) {
      e.preventDefault();
    }
  }

  return (
    <form method="POST" action="/api/profile" className="space-y-4" onSubmit={handleSubmit} noValidate>
      <FormField
        id="weight"
        type="number"
        step="0.1"
        min={MIN_WEIGHT}
        max={MAX_WEIGHT}
        label="Waga (kg)"
        value={weightValue}
        onChange={(v) => {
          setWeightValue(v);
          clearError("weight");
        }}
        placeholder="np. 82,5"
        error={errors.weight}
        icon={<Scale className="size-4" />}
      />

      <FormField
        id="goal_weight"
        type="number"
        step="0.1"
        min={MIN_WEIGHT}
        max={MAX_WEIGHT}
        label="Waga docelowa (kg)"
        value={goalWeightValue}
        onChange={(v) => {
          setGoalWeightValue(v);
          clearError("goal_weight");
        }}
        placeholder="np. 75"
        error={errors.goal_weight}
        icon={<Target className="size-4" />}
      />

      <div>
        <span className="mb-1 block text-sm text-blue-100/80">Wykluczenia dietetyczne</span>
        <div className="space-y-2">
          {DIETARY_EXCLUSION_OPTIONS.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-sm text-blue-100/80">
              <Checkbox
                name="dietary_exclusions"
                value={option.value}
                checked={selectedExclusions.has(option.value)}
                onCheckedChange={(checked) => {
                  toggleExclusion(option.value, checked === true);
                }}
              />
              {option.label}
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="flex items-center gap-2 text-sm text-blue-100/80">
          <Checkbox
            name="doctor_advised_different_protein"
            value="1"
            checked={doctorAdvised}
            onCheckedChange={(checked) => {
              setDoctorAdvised(checked === true);
            }}
            aria-describedby="doctor-advised-consent"
          />
          {PROTEIN_OPT_OUT.settingLabel}
        </label>
        <p id="doctor-advised-consent" className="mt-1 text-xs text-blue-100/60">
          {PROTEIN_OPT_OUT.consentStatement}
        </p>
      </div>

      {success ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-900/30 px-3 py-2 text-sm text-emerald-300">
          Profil został zaktualizowany.
        </p>
      ) : null}

      <ServerError message={error} />

      <SubmitButton pendingText="Zapisywanie..." icon={<Save className="size-4" />}>
        Zapisz profil
      </SubmitButton>
    </form>
  );
}
