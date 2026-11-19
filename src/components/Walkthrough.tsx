import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import walkthroughVideo from "@/assets/huntbro-walkthrough-sound.mp4.asset.json";
import walkthroughPoster from "@/assets/huntbro-walkthrough.jpg.asset.json";

const chapters = [
  { title: "Hunter Feed", time: 0, stamp: "0:00" },
  { title: "Job Tracker", time: 20, stamp: "0:20" },
  { title: "Interview Prep", time: 40, stamp: "0:40" },
  { title: "Outreach", time: 60, stamp: "1:00" },
];

const WalkthroughContext = createContext<(() => void) | null>(null);

export function useWalkthrough() {
  const open = useContext(WalkthroughContext);
  if (!open) throw new Error("Walkthrough controls require WalkthroughProvider");
  return open;
}

export function WalkthroughPlayer() {
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const [pendingTime, setPendingTime] = useState<number | null>(null);

  function seek(time: number) {
    const player = video.current;
    if (!player) return;
    if (player.readyState < 1) {
      setPendingTime(time);
      player.load();
      return;
    }
    player.currentTime = time;
    void player.play().catch(() => { /* Native play controls remain available. */ });
  }

  return (
    <div className="min-w-0 space-y-3">
      <video
        ref={video}
        className="aspect-video w-full rounded-lg bg-muted object-contain"
        controls
        playsInline
        preload="none"
        poster={walkthroughPoster.url}
        aria-label="HuntBro sample walkthrough video"
        onError={() => setFailed(true)}
        onLoadedMetadata={() => {
          if (pendingTime !== null) { seek(pendingTime); setPendingTime(null); }
        }}
        onTimeUpdate={() => {
          const time = video.current?.currentTime ?? 0;
          setActive(Math.min(3, Math.floor(time / 20)));
        }}
      >
        <source src={walkthroughVideo.url} type="video/mp4" onError={() => setFailed(true)} />
        <track kind="captions" src="/media/huntbro-walkthrough.vtt" srcLang="en" label="English" />
      </video>
      {failed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>The video couldn’t load. Please try again.</span>
          <Button variant="outline" size="sm" onClick={() => { setFailed(false); video.current?.load(); }}>
            <RotateCcw className="mr-2 h-4 w-4" /> Retry
          </Button>
        </div>
      )}
      <div aria-label="Video chapters" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {chapters.map((chapter, i) => (
          <Button key={chapter.title} variant={active === i ? "default" : "outline"}
            className="h-auto min-h-11 whitespace-normal px-2 py-2 text-xs sm:text-sm"
            aria-pressed={active === i} onClick={() => seek(chapter.time)}>
            <span>{chapter.title}<span className="block text-xs">{chapter.stamp}</span></span>
          </Button>
        ))}
      </div>
    </div>
  );
}

export function WalkthroughProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  return (
    <WalkthroughContext.Provider value={() => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
    }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          onCloseAutoFocus={(event) => { event.preventDefault(); opener.current?.focus(); }}
          className="walkthrough-dialog max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-4xl overflow-y-auto rounded-lg p-4 sm:p-6">
          <div className="pr-8">
            <DialogTitle>HuntBro walkthrough</DialogTitle>
            <DialogDescription className="mt-2">1 min 20 sec · Sample data · No sign-in needed</DialogDescription>
          </div>
          {open && <WalkthroughPlayer />}
        </DialogContent>
      </Dialog>
    </WalkthroughContext.Provider>
  );
}

export function WalkthroughButton({ compact = false }: { compact?: boolean }) {
  const open = useWalkthrough();
  return (
    <Button variant="ghost" size={compact ? "icon" : "sm"} onClick={open}
      aria-label="Watch HuntBro walkthrough" title="Watch HuntBro walkthrough"
      className={compact ? "h-9 w-9 shrink-0" : "w-full justify-start"}>
      <Play className={compact ? "h-4 w-4" : "mr-2 h-4 w-4"} />
      {!compact && "Walkthrough & Guide"}
    </Button>
  );
}