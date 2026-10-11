import { Alert, AlertDescription } from "@/components/ui/alert";

interface Props {
  variant: "success" | "destructive";
  message?: string | null;
}

export function FormMessage({ variant, message }: Props) {
  if (!message) return null;
  return (
    <Alert variant={variant} role={undefined}>
      <AlertDescription className="text-card-foreground">{message}</AlertDescription>
    </Alert>
  );
}
