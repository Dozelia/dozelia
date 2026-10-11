import { Alert, AlertDescription } from "@/components/ui/alert";

interface ServerErrorProps {
  message?: string | null;
}

export function ServerError({ message }: ServerErrorProps) {
  if (!message) return null;

  return (
    <Alert variant="destructive">
      <AlertDescription className="text-card-foreground font-medium">{message}</AlertDescription>
    </Alert>
  );
}
