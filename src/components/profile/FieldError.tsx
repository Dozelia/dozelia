import { CircleAlert } from "lucide-react";

interface Props {
  id: string;
  message?: string | null;
}

export function FieldError({ id, message }: Props) {
  if (!message) return null;
  return (
    <p id={id} className="text-destructive flex items-start gap-2 text-[15px] font-semibold">
      <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      {message}
    </p>
  );
}
