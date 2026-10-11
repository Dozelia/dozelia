import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  id: string;
  name?: string;
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  hint?: ReactNode;
  hintId?: string;
  icon: ReactNode;
  endContent?: ReactNode;
  disabled?: boolean;
  min?: string | number;
  max?: string | number;
  step?: string | number;
}

export function FormField({
  id,
  name,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  error,
  hint,
  hintId,
  icon,
  endContent,
  disabled = false,
  min,
  max,
  step,
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-foreground text-[15px] font-semibold">
        {label}
      </label>
      <div className="relative">
        <span
          aria-hidden="true"
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 flex size-4 -translate-y-1/2 items-center justify-center"
        >
          {icon}
        </span>
        <Input
          id={id}
          name={name ?? id}
          type={type}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
          }}
          placeholder={placeholder}
          min={min}
          max={max}
          step={step}
          readOnly={disabled || undefined}
          aria-disabled={disabled || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "bg-card text-foreground placeholder:text-muted-foreground hover:border-foreground aria-invalid:border-destructive min-h-12 rounded-md border pl-10 text-[17px] shadow-none md:text-[17px]",
            "focus-visible:outline-ring focus-visible:ring-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-solid",
            "dark:bg-card aria-invalid:border-2 aria-invalid:ring-0",
            endContent ? "pr-12" : "pr-3",
            disabled &&
              "bg-muted text-muted-foreground border-input dark:bg-muted hover:border-input cursor-not-allowed border-dashed",
          )}
        />
        {endContent}
      </div>
      {error ? (
        <p id={errorId} className="text-destructive flex items-start gap-2 text-[15px] font-semibold">
          <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
          {error}
        </p>
      ) : (
        hint
      )}
    </div>
  );
}
