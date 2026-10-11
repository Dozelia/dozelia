import { Eye, EyeOff } from "lucide-react";

interface PasswordToggleProps {
  visible: boolean;
  onToggle: () => void;
  disabled?: boolean;
  controls?: string;
}

export function PasswordToggle({ visible, onToggle, disabled = false, controls }: PasswordToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-controls={controls}
      aria-pressed={visible}
      className="text-primary hover:bg-secondary focus-visible:outline-ring disabled:text-muted-foreground absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-md transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-solid disabled:cursor-not-allowed disabled:hover:bg-transparent"
      aria-label={visible ? "Ukryj hasło" : "Pokaż hasło"}
    >
      {visible ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
    </button>
  );
}
