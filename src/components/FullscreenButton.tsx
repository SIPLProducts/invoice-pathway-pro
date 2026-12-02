import { useEffect, useState } from "react";
import { Maximize, Minimize } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function FullscreenButton() {
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));
  const [available, setAvailable] = useState(Boolean(document.fullscreenEnabled));
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const sync = () => {
      setFullscreen(Boolean(document.fullscreenElement));
      setAvailable(Boolean(document.fullscreenEnabled));
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggle = async () => {
    if (pending) return;
    setPending(true);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
      setFullscreen(Boolean(document.fullscreenElement));
    } catch {
      toast.error("Fullscreen could not be changed. Please try opening the app in its own browser tab.");
    } finally {
      setPending(false);
    }
  };

  if (!available) return null;
  const label = fullscreen ? "Restore window" : "Enter fullscreen";
  const Icon = fullscreen ? Minimize : Maximize;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} aria-pressed={fullscreen} disabled={pending} onClick={toggle}>
          <Icon className="h-4 w-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}