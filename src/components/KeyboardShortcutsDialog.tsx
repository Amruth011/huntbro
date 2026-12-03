import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LIST_SHORTCUTS } from "@/lib/list-shortcuts";

export function KeyboardShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Work through your applications without the mouse. Shortcuts pause while you type.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y">
          {LIST_SHORTCUTS.map((s) => (
            <li key={s.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm">
              <span className="min-w-0">{s.label}</span>
              <span className="flex shrink-0 gap-1">
                {s.keys.map((k) => (
                  <kbd key={k} className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{k}</kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
