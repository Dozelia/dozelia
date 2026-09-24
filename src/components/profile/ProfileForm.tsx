import React, { useState } from "react";
import { Scale, Target, Save } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";

const WEIGHT_PATTERN = /^\d{1,3}(\.\d)?$/;
const MIN_WEIGHT = 30;
const MAX_WEIGHT = 300;

interface Props {
  weight: number | null;
  goalWeight: number | null;
  success?: boolean;
  error?: string | null;
}

function validateWeight(value: string, required: boolean) {
  if (!value.trim()) {
    return required ? "Weight is required" : undefined;
  }
  if (!WEIGHT_PATTERN.test(value)) {
    return "Enter a number with at most 1 decimal place";
  }
  const numeric = Number(value);
  if (numeric < MIN_WEIGHT || numeric > MAX_WEIGHT) {
    return `Enter a value between ${MIN_WEIGHT} and ${MAX_WEIGHT}`;
  }
  return undefined;
}

export default function ProfileForm({ weight, goalWeight, success, error }: Props) {
  const [weightValue, setWeightValue] = useState(weight != null ? String(weight) : "");
  const [goalWeightValue, setGoalWeightValue] = useState(goalWeight != null ? String(goalWeight) : "");
  const [errors, setErrors] = useState<{ weight?: string; goal_weight?: string }>({});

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
        label="Weight (kg)"
        value={weightValue}
        onChange={(v) => {
          setWeightValue(v);
          clearError("weight");
        }}
        placeholder="e.g. 82.5"
        error={errors.weight}
        icon={<Scale className="size-4" />}
      />

      <FormField
        id="goal_weight"
        type="number"
        step="0.1"
        min={MIN_WEIGHT}
        max={MAX_WEIGHT}
        label="Goal weight (kg)"
        value={goalWeightValue}
        onChange={(v) => {
          setGoalWeightValue(v);
          clearError("goal_weight");
        }}
        placeholder="e.g. 75"
        error={errors.goal_weight}
        icon={<Target className="size-4" />}
      />

      {success ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-900/30 px-3 py-2 text-sm text-emerald-300">
          Profile updated successfully.
        </p>
      ) : null}

      <ServerError message={error} />

      <SubmitButton pendingText="Saving..." icon={<Save className="size-4" />}>
        Save profile
      </SubmitButton>
    </form>
  );
}
