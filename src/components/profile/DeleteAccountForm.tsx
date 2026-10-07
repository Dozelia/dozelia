import { useState } from "react";
import { Trash2 } from "lucide-react";
import { ServerError } from "@/components/auth/ServerError";

const CONFIRM_TEXT = "DELETE";

interface Props {
  error?: string | null;
}

export default function DeleteAccountForm({ error }: Props) {
  const [value, setValue] = useState("");

  return (
    <form method="POST" action="/api/account/delete" className="space-y-3">
      <p className="text-sm text-blue-100/80">
        Trwale usuwa Twoje konto i wszystkie Twoje dane (profil, dziennik dawek). Tej operacji nie można cofnąć.
      </p>

      <label className="block text-sm text-blue-100/80" htmlFor="confirm">
        Wpisz <span className="font-mono font-semibold text-red-300">{CONFIRM_TEXT}</span>, aby potwierdzić
      </label>
      <input
        id="confirm"
        name="confirm"
        type="text"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
        }}
        className="w-full rounded-lg border border-red-500/30 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-red-400"
      />

      <ServerError message={error} />

      <button
        type="submit"
        disabled={value !== CONFIRM_TEXT}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-900/20 px-4 py-2 text-sm text-red-300 transition-colors hover:bg-red-900/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-red-900/20"
      >
        <Trash2 className="size-4" />
        Usuń moje konto
      </button>
    </form>
  );
}
