import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { getStoredTheme, setTheme, getStoredWarmth, setWarmth, type Theme } from "@/lib/theme";

export function ThemeToggle() {
  const [theme, setT] = useState<Theme>("light");
  const [warmth, setW] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => { setT(getStoredTheme()); setW(getStoredWarmth()); }, [open]);
  const pick = (t: Theme) => { setTheme(t); setT(t); };
  const adjustWarmth = (values: number[]) => {
    const value = values[0];
    if (value === undefined) return;
    setW(value);
    setWarmth(value);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Change theme">
          <Sun className="h-[18px] w-[18px] dark:hidden" />
          <Moon className="hidden h-[18px] w-[18px] dark:block" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-4">
        <div className="text-sm font-semibold">Appearance</div>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Theme">
          <Button variant={theme === "light" ? "default" : "outline"} size="sm" aria-pressed={theme === "light"} onClick={() => pick("light")}><Sun className="mr-2 h-4 w-4" />Light</Button>
          <Button variant={theme === "dark" ? "default" : "outline"} size="sm" aria-pressed={theme === "dark"} onClick={() => pick("dark")}><Moon className="mr-2 h-4 w-4" />Dark</Button>
        </div>
        <div className="space-y-3 border-t border-border pt-3">
          <div className="flex items-center justify-between text-xs">
            <label id="warmth-label" className="font-medium">Warmth</label>
            <output className="tabular-nums text-muted-foreground">{warmth}%</output>
          </div>
          <Slider value={[warmth]} min={0} max={100} step={1} onValueChange={adjustWarmth} aria-labelledby="warmth-label" aria-label="Screen warmth" />
          <div className="flex justify-between text-xs text-muted-foreground"><span>Neutral</span><span>Warm</span></div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
