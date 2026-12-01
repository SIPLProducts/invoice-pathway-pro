import * as React from "react";

import { cn } from "@/lib/utils";
import { fieldState } from "@/lib/fieldState";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, onChange, ...props }, ref) => {
    const [localValue, setLocalValue] = React.useState(props.defaultValue ?? "");
    const filled = String(props.value ?? localValue).trim().length > 0;
    return (
      <input
        type={type}
        className={cn(
          "portal-input flex h-10 w-full rounded-md border-b border-input bg-background px-3 py-2 text-base file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        ref={ref}
        {...props}
        data-filled={filled}
        data-field-state={fieldState(props.value ?? localValue, { invalid: props["aria-invalid"] === true || props["aria-invalid"] === "true", readOnly: props.readOnly, disabled: props.disabled })}
        onChange={(event) => {
          setLocalValue(event.currentTarget.value);
          onChange?.(event);
        }}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
