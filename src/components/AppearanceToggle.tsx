import { Sparkles, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function AppearanceToggle() {
  const { theme = "light", setTheme } = useTheme();
  const current = theme === "glassy" ? "glassy" : "light";
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon" aria-label="Appearance" title={`Appearance: ${current === "glassy" ? "Glassy" : "Light"}`}>
        {current === "glassy" ? <Sparkles className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-44">
      <DropdownMenuLabel>Appearance</DropdownMenuLabel>
      <DropdownMenuRadioGroup value={current} onValueChange={setTheme}>
        <DropdownMenuRadioItem value="light"><Sun className="mr-2 h-4 w-4" />Light</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="glassy"><Sparkles className="mr-2 h-4 w-4" />Glassy</DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
}
