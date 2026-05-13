import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "w-full rounded-md border border-(--color-border) bg-(--color-card) px-3 py-2 text-(--color-foreground) outline-none transition focus:border-(--color-ring) focus:ring-2 focus:ring-(--color-ring) disabled:opacity-50",
        className,
      )}
      {...rest}
    />
  );
});
