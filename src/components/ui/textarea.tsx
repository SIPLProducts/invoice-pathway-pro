import * as React from "react";

import { cn } from "@/lib/utils";
import { fieldState } from "@/lib/fieldState";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, onChange, ...props }, ref) => {
  const [localValue, setLocalValue] = React.useState(props.defaultValue ?? "");
  return (
    <textarea
      className={cn(
        "portal-input flex min-h-[80px] w-full rounded-md border-b border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
      data-filled={String(props.value ?? localValue).trim().length > 0}
      data-field-state={fieldState(props.value ?? localValue, { invalid: props["aria-invalid"] === true || props["aria-invalid"] === "true", readOnly: props.readOnly, disabled: props.disabled })}
      onChange={(event) => {
        setLocalValue(event.currentTarget.value);
        onChange?.(event);
      }}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
