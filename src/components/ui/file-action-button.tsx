import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CircleAlert, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type FileActionState = "idle" | "preparing" | "success" | "error";

interface FileActionButtonProps extends Omit<ButtonProps, "asChild" | "children" | "onClick"> {
  label: string;
  onAction: () => void | Promise<void>;
  onError?: (error: unknown) => void;
  icon?: ReactNode;
  preparingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
}

export function FileActionButton({
  label,
  onAction,
  onError,
  icon,
  preparingLabel = "Preparing…",
  successLabel = "Download started",
  errorLabel = "Try again",
  className,
  disabled,
  variant = "outline",
  effect = "fill",
  ...props
}: FileActionButtonProps) {
  const [state, setState] = useState<FileActionState>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  const resetLater = (delay: number) => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => {
      if (mounted.current) setState("idle");
    }, delay);
  };

  const run = async () => {
    if (busy.current) return;
    busy.current = true;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    setState("preparing");
    try {
      // Invoke synchronously before awaiting so short exports retain browser user activation.
      await onAction();
      if (!mounted.current) return;
      setState("success");
      resetLater(1800);
    } catch (error) {
      if (!mounted.current) return;
      setState("error");
      if (onError) {
        onError(error);
      } else {
        toast.error("Could not start download", {
          description: error instanceof Error ? error.message : String(error),
        });
      }
      resetLater(2200);
    } finally {
      busy.current = false;
    }
  };

  const activeLabelIndex = state === "preparing" ? 1 : state === "success" ? 2 : state === "error" ? 3 : 0;
  const currentIcon =
    state === "preparing" ? (
      <Loader2 className="file-action-state-icon animate-spin" aria-hidden="true" />
    ) : state === "success" ? (
      <Check className="file-action-state-icon" aria-hidden="true" />
    ) : state === "error" ? (
      <CircleAlert className="file-action-state-icon" aria-hidden="true" />
    ) : (
      icon ?? <Download className="file-action-state-icon" aria-hidden="true" />
    );

  return (
    <Button
      {...props}
      variant={variant}
      effect={effect}
      className={cn("file-action-button", className)}
      disabled={disabled || state === "preparing"}
      aria-busy={state === "preparing"}
      data-state={state}
      onClick={run}
    >
      {currentIcon}
      <span className="file-action-labels" aria-live="polite" aria-atomic="true">
        {[label, preparingLabel, successLabel, errorLabel].map((text, index) => (
          <span
            key={`${index}-${text}`}
            className={cn("file-action-label", index === activeLabelIndex ? "opacity-100" : "opacity-0")}
            aria-hidden={index !== activeLabelIndex}
          >
            {text}
          </span>
        ))}
      </span>
    </Button>
  );
}
