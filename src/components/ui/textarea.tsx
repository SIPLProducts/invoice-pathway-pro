import * as React from "react";

import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, onChange, ...props }, ref) => {
  const [localValue, setLocalValue] = React.useState(props.defaultValue ?? "");
  return (
    <textarea
      className={cn(
        "portal-input flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
      data-filled={String(props.value ?? localValue).trim().length > 0}
      onChange={(event) => {
        setLocalValue(event.currentTarget.value);
        onChange?.(event);
      }}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
