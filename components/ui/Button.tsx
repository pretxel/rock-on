import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "destructive";
type Size = "sm" | "md" | "lg";

const variantStyles: Record<Variant, string> = {
  primary:
    "bg-(--color-primary) text-(--color-primary-foreground) hover:opacity-90 disabled:opacity-50",
  secondary:
    "bg-(--color-secondary) text-(--color-secondary-foreground) hover:opacity-90 disabled:opacity-50",
  ghost:
    "bg-transparent text-(--color-foreground) hover:bg-(--color-secondary) disabled:opacity-50",
  destructive:
    "bg-(--color-destructive) text-(--color-destructive-foreground) hover:opacity-90 disabled:opacity-50",
};

const sizeStyles: Record<Size, string> = {
  sm: "px-3 py-1.5 text-sm rounded-md",
  md: "px-4 py-2 rounded-md",
  lg: "px-6 py-3 text-lg rounded-lg",
};

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center font-medium transition outline-none focus-visible:ring-2 focus-visible:ring-(--color-ring) disabled:cursor-not-allowed",
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...rest}
    />
  );
});
