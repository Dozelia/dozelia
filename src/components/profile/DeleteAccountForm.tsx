import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError } from "@/components/profile/FieldError";
import { TOUCH_INPUT } from "@/components/profile/ProfileField";

const CONFIRM_TEXT = "DELETE";

interface Props {
  error?: string | null;
}

export default function DeleteAccountForm({ error }: Props) {
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);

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
    <form
      method="POST"
      action="/api/account/delete"
      className="grid gap-3"
      onSubmit={() => {
        setPending(true);
      }}
    >
      <p className="text-muted-foreground text-[15px]">
        Trwale usuwa Twoje konto i wszystkie Twoje dane (profil, dziennik dawek). Tej operacji nie można cofnąć.
      </p>

      <label className="text-card-foreground text-[17px]" htmlFor="confirm">
        Wpisz <span className="text-destructive font-mono font-semibold">{CONFIRM_TEXT}</span>, aby potwierdzić
      </label>
      <Input
        id="confirm"
        name="confirm"
        type="text"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "confirm-error" : undefined}
        className={TOUCH_INPUT}
      />

      <FieldError id="confirm-error" message={error} />

      <Button
        type="submit"
        variant="destructive"
        size="touch"
        className="dark:bg-destructive w-full"
        disabled={value !== CONFIRM_TEXT || pending}
      >
        <Trash2 aria-hidden="true" />
        Usuń moje konto
      </Button>
    </form>
  );
}
