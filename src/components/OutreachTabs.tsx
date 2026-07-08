import { Link } from "@tanstack/react-router";
import { Building2, Send, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/outreach", label: "Contacts", icon: Building2 },
  { to: "/cold", label: "Sent mail", icon: Send },
  { to: "/templates", label: "Templates", icon: MessageSquareText },
] as const;

export function OutreachTabs() {
  return (
    <nav className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
      {tabs.map((t) => {
        const Icon = t.icon;
        return (
          <Link
            key={t.to}
            to={t.to}
            activeOptions={{ exact: true }}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              "text-muted-foreground hover:text-foreground hover:bg-background/60",
            )}
            activeProps={{
              className: "bg-background text-foreground shadow-sm",
            }}
          >
            <Icon className="h-4 w-4" />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
