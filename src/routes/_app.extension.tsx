import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Download, Chrome, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/extension")({
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { property: "og:title", content: "Browser extension — Huntbro" },
      { property: "og:description", content: "Install the Huntbro browser extension to save jobs from any page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Browser extension — Huntbro" },
      { name: "description", content: "Install the Huntbro browser extension to save jobs from any page." },
    ],
  }),
  component: ExtensionPage,
});

function ExtensionPage() {
  const download = () => {
    fetch("/huntbro-extension.zip")
      .then((res) => {
        if (!res.ok) throw new Error(`Download failed: ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "huntbro-extension.zip";
        a.click();
        URL.revokeObjectURL(a.href);
        toast.success("Extension downloaded");
      })
      .catch((err) => toast.error(err.message));
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Huntbro browser extension</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          One-click save any job posting from LinkedIn, Wellfound, Indeed, or a company careers page — the AI extractor fills in the rest.
        </p>
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2">
            <Chrome className="h-6 w-6 text-primary" />
          </div>
          <div>
            <div className="font-medium">HuntBro — Save Job</div>
            <div className="text-xs text-muted-foreground">Chrome, Edge, Brave, Arc, Opera</div>
          </div>
        </div>
        <Button onClick={download} className="w-full sm:w-auto">
          <Download className="mr-2 h-4 w-4" /> Download extension (.zip)
        </Button>
      </Card>

      <Card className="p-6 space-y-3">
        <h2 className="font-medium">Install in 4 steps</h2>
        <ol className="space-y-2 text-sm text-muted-foreground">
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 mt-0.5 text-primary shrink-0" /> Unzip the downloaded file.</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 mt-0.5 text-primary shrink-0" /> Open <code className="rounded bg-muted px-1 text-xs">chrome://extensions</code> in your browser.</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 mt-0.5 text-primary shrink-0" /> Turn on <b>Developer mode</b> (top-right).</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 mt-0.5 text-primary shrink-0" /> Click <b>Load unpacked</b> and pick the unzipped folder.</li>
        </ol>
      </Card>

      <Card className="p-6 space-y-2">
        <h2 className="font-medium">How to use it</h2>
        <p className="text-sm text-muted-foreground">
          Open any job posting, click the HuntBro icon in your toolbar, then hit <b>Save this job</b>. It opens Huntbro's Add Job form pre-filled with the page URL and title — run the AI extractor to complete the rest.
        </p>
      </Card>
    </div>
  );
}
