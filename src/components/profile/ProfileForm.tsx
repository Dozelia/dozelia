import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { FormMessage } from "@/components/profile/FormMessage";
import { ProfileField } from "@/components/profile/ProfileField";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ERROR_MESSAGES } from "@/lib/errors";
import { PROTEIN_OPT_OUT } from "@/lib/services/protein";
import type { DietaryExclusion } from "@/types";

const WEIGHT_PATTERN = /^\d{1,3}(\.\d)?$/;
const MIN_WEIGHT = 30;
const MAX_WEIGHT = 300;

const CHECK_ROW =
  "border-input bg-card hover:border-foreground hover:bg-secondary flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-[17px]";
const CHECKBOX =
  "bg-card dark:bg-card size-6 focus-visible:ring-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ring";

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
  const [pending, setPending] = useState(false);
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
      return;
    }
    setPending(true);
  }

  useEffect(() => {
    function reset(event: PageTransitionEvent) {
      if (event.persisted) setPending(false);
    }
    window.addEventListener("pageshow", reset);
    return () => {
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  return (
    <Card className="border-border gap-4 rounded-xl p-5 shadow-none">
      <form method="POST" action="/api/profile" className="grid gap-4" onSubmit={handleSubmit} noValidate>
        <ProfileField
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
        />

        <ProfileField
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
        />

        <fieldset className="grid min-w-0 gap-2">
          <legend className="text-foreground mb-1.5 p-0 text-[15px] font-semibold">Wykluczenia dietetyczne</legend>
          <div className="grid gap-2">
            {DIETARY_EXCLUSION_OPTIONS.map((option) => (
              <label key={option.value} className={CHECK_ROW}>
                <Checkbox
                  name="dietary_exclusions"
                  value={option.value}
                  checked={selectedExclusions.has(option.value)}
                  onCheckedChange={(checked) => {
                    toggleExclusion(option.value, checked === true);
                  }}
                  className={CHECKBOX}
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-2">
          <label className={CHECK_ROW}>
            <Checkbox
              name="doctor_advised_different_protein"
              value="1"
              checked={doctorAdvised}
              onCheckedChange={(checked) => {
                setDoctorAdvised(checked === true);
              }}
              aria-describedby="doctor-advised-consent"
              className={CHECKBOX}
            />
            {PROTEIN_OPT_OUT.settingLabel}
          </label>
          <p id="doctor-advised-consent" className="text-muted-foreground text-[15px]">
            {PROTEIN_OPT_OUT.consentStatement}
          </p>
        </div>

        <FormMessage variant="success" message={success ? "Profil został zaktualizowany." : null} />

        <FormMessage variant="destructive" message={error} />

        <Button type="submit" size="touch" className="w-full" disabled={pending}>
          {pending ? (
            <>
              <span
                aria-hidden="true"
                className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
              Zapisywanie...
            </>
          ) : (
            <>
              <Save aria-hidden="true" />
              Zapisz profil
            </>
          )}
        </Button>
      </form>
    </Card>
  );
}
