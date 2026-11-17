import { RouteError, RouteNotFound } from "@/components/RouteError";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/local-db";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Logo } from "@/components/Logo";

export const Route = createFileRoute("/auth")({
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <RouteNotFound />,
  head: () => ({
    meta: [
      { property: "og:title", content: "Sign in — Huntbro" },
      { property: "og:description", content: "Sign in or create your Huntbro account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Sign in — Huntbro" },
      { name: "description", content: "Sign in or create your Huntbro account." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("signin");
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/community" });
  }, [user, loading, navigate]);

  useEffect(() => {
    // Auto-focus email when tab switches
    setTimeout(() => emailRef.current?.focus(), 50);
  }, [activeTab]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      if (activeTab === "signin") signIn();
      else signUp();
    }
  };

  const signIn = async () => {
    if (!email || !password) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) toast.error(error.message);
    else navigate({ to: "/community" });
  };

  const signUp = async () => {
    if (!email || password.length < 6) return;
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else if (data.session) {
      toast.success("Account created — you're signed in!");
      navigate({ to: "/community" });
    } else {
      toast.success("Check your email and click the confirmation link, then sign in.", { duration: 10000 });
      setActiveTab("signin");
    }
  };

  const google = async () => {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/community",
    });
    if (result.error) {
      setBusy(false);
      toast.error("Google sign-in failed");
    }
  };

  const canSignIn = !!email && !!password;
  const canSignUp = !!email && password.length >= 6;

  return (
    <div
      className="grid min-h-screen place-items-center px-4"
      style={{ background: "var(--gradient-hero)" }}
    >
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2">
          <Logo className="h-[38px] w-[38px] rounded-lg" />
          <span className="text-xl font-bold tracking-tight">Huntbro</span>
        </Link>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-xl">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2 h-10">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="signin" className="space-y-4 pt-5">
              <FieldEmail
                ref={emailRef}
                value={email}
                onChange={setEmail}
                onKeyDown={handleKeyDown}
              />
              <FieldPassword
                value={password}
                onChange={setPassword}
                show={showPassword}
                onToggleShow={() => setShowPassword((s) => !s)}
                onKeyDown={handleKeyDown}
              />
              <Button
                className="w-full h-10 font-semibold"
                onClick={signIn}
                disabled={busy || !canSignIn}
              >
                {busy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Sign in
              </Button>
              <button
                type="button"
                className="block w-full text-center text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                disabled={busy}
                onClick={async () => {
                  if (!email) { toast.error("Enter your email above first"); return; }
                  setBusy(true);
                  const { error } = await supabase.auth.resetPasswordForEmail(email, {
                    redirectTo: `${window.location.origin}/reset-password`,
                  });
                  setBusy(false);
                  if (error) toast.error(error.message);
                  else toast.success("Reset link sent — check your email (and spam folder).", { duration: 10000 });
                }}
              >
                Forgot password?
              </button>
            </TabsContent>

            <TabsContent value="signup" className="space-y-4 pt-5">
              <FieldEmail
                ref={emailRef}
                value={email}
                onChange={setEmail}
                onKeyDown={handleKeyDown}
              />
              <FieldPassword
                value={password}
                onChange={setPassword}
                show={showPassword}
                onToggleShow={() => setShowPassword((s) => !s)}
                onKeyDown={handleKeyDown}
              />
              <p className="text-xs text-muted-foreground -mt-2">
                Password must be at least 6 characters.
              </p>
              <Button
                className="w-full h-10 font-semibold"
                onClick={signUp}
                disabled={busy || !canSignUp}
              >
                {busy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Create account
              </Button>
            </TabsContent>
          </Tabs>
          {false && (
            <Button variant="outline" className="mt-5 w-full h-10 font-medium" onClick={google} disabled={busy}>
              <GoogleIcon className="mr-2 h-4 w-4" />
              Continue with Google
            </Button>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          By continuing, you agree to our{" "}
          <Link to="/terms" className="underline underline-offset-2 hover:text-foreground">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground">
            Privacy Policy
          </Link>
          .
        </p>

      </div>
    </div>
  );
}

function FieldEmail({
  value,
  onChange,
  onKeyDown,
  ref,
}: {
  value: string;
  onChange: (v: string) => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  ref?: React.Ref<HTMLInputElement>;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="email">Email</Label>
      <Input
        ref={ref}
        id="email"
        type="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="you@example.com"
        autoComplete="email"
      />
    </div>
  );
}

function FieldPassword({
  value,
  onChange,
  show,
  onToggleShow,
  onKeyDown,
}: {
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggleShow: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="password">Password</Label>
      <div className="relative">
        <Input
          id="password"
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="••••••••"
          autoComplete="current-password"
          className="pr-10"
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
          tabIndex={-1}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.26 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

