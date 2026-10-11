import { Input } from "@/components/ui/input";
import { FieldError } from "@/components/profile/FieldError";

export const TOUCH_INPUT =
  "h-auto min-h-12 text-[17px] md:text-[17px] rounded-md border-input bg-card dark:bg-card text-card-foreground tabular-nums hover:border-foreground shadow-none focus-visible:ring-0 focus-visible:border-input focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ring aria-invalid:border-2 aria-invalid:border-destructive aria-invalid:ring-0 disabled:border-dashed disabled:bg-muted dark:disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100";

interface Props {
  id: string;
  name?: string;
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  disabled?: boolean;
}

export function ProfileField({
  id,
  name,
  label,
  type,
  value,
  onChange,
  placeholder,
  error,
  min,
  max,
  step,
  disabled,
}: Props) {
  const errorId = `${id}-error`;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-foreground text-[15px] font-semibold">
        {label}
      </label>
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
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={TOUCH_INPUT}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}
