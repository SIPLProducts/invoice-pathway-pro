import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, ShieldCheck, Lock, Mail, Building2, ArrowRight, CheckCircle2, UserRound } from "lucide-react";
import logo from "@/assets/rithwik-logo.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export default function Login() {
  const navigate = useNavigate();
  const { session, signIn } = useAuth();
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (session) navigate("/", { replace: true });
  }, [session, navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (!login || !password) {
      toast.error("Enter your SAP User ID or email, and password");
      return;
    }
    setLoading(true);
    const { error } = await signIn(login, password);
    setLoading(false);
    if (error) {
      toast.error(error === "Invalid login credentials" ? "Invalid credentials" : error);
      return;
    }
    toast.success("Welcome back");
    navigate("/", { replace: true });
  };

  const onForgot = async () => {
    if (!login.includes("@")) {
      toast.error("Enter your email address above to reset your password");
      return;
    }
    setResetting(true);
    const { error } = await supabase.auth.resetPasswordForEmail(login.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setResetting(false);
    if (error) toast.error(error.message);
    else toast.success("Password reset link sent to your email");
  };

  return (
    <div className="min-h-screen w-full bg-background lg:grid lg:grid-cols-[1fr_minmax(420px,560px)]">
      <aside className="relative hidden overflow-hidden bg-gradient-primary lg:flex lg:flex-col lg:justify-between lg:p-12 text-primary-foreground">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, white 1px, transparent 1px), radial-gradient(circle at 80% 60%, white 1px, transparent 1px)",
            backgroundSize: "44px 44px, 64px 64px",
          }}
        />
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-primary-glow/30 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />

        <div className="relative z-10 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 backdrop-blur-sm ring-1 ring-white/20">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="font-display text-lg font-bold tracking-tight">DMR & GRN Portal</div>
              <div className="text-xs uppercase tracking-[0.2em] text-primary-foreground/70">Enterprise Edition</div>
            </div>
          </div>
          <div className="inline-flex items-center rounded-xl bg-white px-5 py-3 shadow-lg ring-1 ring-white/30">
            <img src={logo} alt="Rithwik" className="h-12 w-auto" />
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium uppercase tracking-wider ring-1 ring-white/20 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
            SAP S/4HANA Connected
          </div>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight">
            Digitize site receipts.
            <br />
            <span className="text-primary-foreground/70">Accelerate GRN posting.</span>
          </h1>
          <ul className="space-y-3 text-sm text-primary-foreground/90">
            {[
              "Role-based access across every plant",
              "Auto-validated PO, GSTIN, HSN & tax codes",
              "Real-time GRN, MIRO and payment tracking",
            ].map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[11px] text-primary-foreground/60">
          <span>© {new Date().getFullYear()} Rithwik Projects Pvt. Ltd.</span>
          <span>v2.4.1</span>
        </div>
      </aside>

      <main className="login-panel flex min-h-screen flex-col justify-center">
        <div className="login-surface mx-auto w-full max-w-md">
          <div className="login-security flex items-center justify-end">
            <span className="login-security-label px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider">
              Secure sign-in
            </span>
          </div>

          <div className="login-avatar mx-auto flex items-center justify-center" aria-hidden="true"><UserRound /></div>
          <h2 className="login-heading font-display text-2xl font-bold">Sign in to your workspace</h2>
          <p className="login-description mt-1.5 text-center text-sm">Use your SAP User ID or work email with your password.</p>

          <form onSubmit={onSubmit} className="login-form space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="company" className="login-label text-xs font-medium">Company</Label>
              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 login-field-icon" />
                <Input id="company" defaultValue="RITHWIK" readOnly className="login-input h-11 pl-10 font-medium" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login" className="login-label text-xs font-medium">SAP User ID or email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 login-field-icon" />
                <Input
                  id="login"
                  aria-invalid={attempted && !login}
                  aria-describedby={attempted && !login ? "login-required-error" : undefined}
                  autoComplete="username"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="sharvi or name@company.com"
                  className="login-input h-11 pl-10"
                />
              </div>
              {attempted && !login && <p id="login-required-error" className="text-xs text-destructive">Enter your SAP User ID or email.</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="login-label text-xs font-medium">Password</Label>
                <Button
                  variant="link"
                  type="button"
                  onClick={onForgot}
                  disabled={resetting}
                  className="login-forgot h-auto p-0 text-xs font-medium"
                >
                  {resetting ? "Sending…" : "Forgot password?"}
                </Button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 login-field-icon" />
                <Input
                  id="password"
                  aria-invalid={attempted && !password}
                  aria-describedby={attempted && !password ? "password-required-error" : undefined}
                  type={showPwd ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="login-input h-11 pl-10 pr-10"
                />
                {attempted && !password && <p id="password-required-error" className="sr-only">Enter your password.</p>}
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  className="login-password-toggle absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2"
                  aria-label={showPwd ? "Hide password" : "Show password"}
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <Button variant="secondary" type="submit" disabled={loading} className="login-submit h-11 w-full text-sm font-semibold">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <p className="login-note text-center text-xs">
            Accounts are created by your administrator in User Management.
          </p>
        </div>
      </main>
    </div>
  );
}
