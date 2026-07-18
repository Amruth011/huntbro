import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Bell, BellOff } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  getCurrentPushSubscription,
  isPushSupported,
  serializeSubscription,
  subscribePush,
  unsubscribePush,
} from "@/lib/push-client";
import { deletePushSubscription, savePushSubscription, sendTestPush } from "@/lib/push.functions";

export function PushToggle({ variant = "sm" }: { variant?: "sm" | "inline" }) {
  const save = useServerFn(savePushSubscription);
  const del = useServerFn(deletePushSubscription);
  const test = useServerFn(sendTestPush);
  const [supported, setSupported] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!isPushSupported()) {
        if (alive) {
          setSupported(false);
          setChecked(true);
        }
        return;
      }
      const sub = await getCurrentPushSubscription();
      if (!alive) return;
      setEnabled(!!sub && Notification.permission === "granted");
      setChecked(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!checked) return null;
  if (!supported) return null;

  const enable = async () => {
    setBusy(true);
    try {
      if (Notification.permission === "denied") {
        toast.error("Notifications blocked. Enable them in your browser settings.");
        return;
      }
      const sub = await subscribePush();
      if (!sub) {
        toast.error("Permission denied");
        return;
      }
      const s = serializeSubscription(sub);
      await save({ data: { ...s, userAgent: navigator.userAgent } });
      setEnabled(true);
      toast.success("Notifications on — you'll get reminders even when the app is closed.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to enable notifications");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const sub = await getCurrentPushSubscription();
      const endpoint = sub?.endpoint;
      await unsubscribePush();
      if (endpoint) await del({ data: { endpoint } }).catch(() => {});
      setEnabled(false);
      toast("Notifications off");
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    try {
      const res = (await test({ data: undefined as never })) as {
        ok: boolean;
        sent: number;
        failed: number;
        subs?: number;
        errors?: string[];
        reason?: string;
      };
      if (res.reason === "no_subscription") {
        toast.error("No push subscription found on the server for this device.");
      } else if (res.ok) {
        toast.success(`Test sent to ${res.sent} device${res.sent === 1 ? "" : "s"}. Watch for the pop-up.`);
      } else {
        toast.error(
          `Push failed (${res.failed}/${res.subs}). ${res.errors?.[0] ?? ""}`.trim(),
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Test failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant={enabled ? "secondary" : "outline"}
        size={variant === "sm" ? "sm" : "default"}
        onClick={enabled ? disable : enable}
        disabled={busy}
        className="gap-1.5"
      >
        {enabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        {enabled ? "Notifications on" : "Enable notifications"}
      </Button>
      {enabled && (
        <Button
          type="button"
          variant="ghost"
          size={variant === "sm" ? "sm" : "default"}
          onClick={sendTest}
          disabled={busy}
        >
          Send test
        </Button>
      )}
    </div>
  );
}
