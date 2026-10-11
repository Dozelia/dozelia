import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SubmitButtonProps {
  pendingText: string;
  icon: ReactNode;
  children: ReactNode;
  pending?: boolean;
}

export function SubmitButton({ pendingText, icon, children, pending: pendingProp = false }: SubmitButtonProps) {
  const status = useFormStatus();
  const pending = pendingProp || status.pending;

  return (
    <Button type="submit" size="touch" disabled={pending} aria-busy={pending || undefined} className="w-full">
      {pending ? (
        <span className="flex items-center gap-2">
          <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          {pendingText}
        </span>
      ) : (
        <span className="flex items-center gap-2">
          {icon}
          {children}
        </span>
      )}
    </Button>
  );
}
