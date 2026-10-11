import * as React from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative grid w-full grid-cols-[1.375rem_1fr] items-start gap-x-3 gap-y-0.5 rounded-lg border px-4 py-3.5 text-[15px]",
  {
    variants: {
      variant: {
        default: "bg-card text-card-foreground",
        destructive: "border-destructive bg-card text-card-foreground",
        warning:
          "border-warning-foreground bg-warning text-warning-foreground *:data-[slot=alert-description]:text-warning-foreground",
        success: "border-success bg-card text-card-foreground",
        info: "border-info bg-card text-card-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const alertIcons = {
  destructive: { Icon: CircleAlert, className: "text-destructive" },
  warning: { Icon: TriangleAlert, className: "" },
  success: { Icon: CircleCheck, className: "text-success" },
  info: { Icon: Info, className: "text-info" },
};

function Alert({
  className,
  variant,
  children,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  const icon = variant && variant !== "default" ? alertIcons[variant] : null;
  return (
    <div data-slot="alert" role="alert" className={cn(alertVariants({ variant }), className)} {...props}>
      {icon ? (
        <icon.Icon aria-hidden="true" className={cn("size-[22px] translate-y-px", icon.className)} />
      ) : (
        <span aria-hidden="true" />
      )}
      {children}
    </div>
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("col-start-2 line-clamp-1 min-h-4 font-medium tracking-tight", className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "text-muted-foreground col-start-2 grid justify-items-start gap-1 text-[15px] [&_p]:leading-relaxed",
        className,
      )}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };
