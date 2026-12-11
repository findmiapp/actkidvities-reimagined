import type { Metadata } from "next";
import Link from "next/link";
import { familyContext } from "@/lib/family";
import { accountAuthConfigured, isDemoUser } from "@/lib/account-auth";
import { accountNext } from "@/lib/account-input";
import { Workspace } from "../workspace-ui";
import { registerAccount, requestAccountRecovery, signInAccount, signOutAccount } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Account | Actkidvities Reimagined",
  robots: { index: false, follow: false },
};

const errors: Record<string, string> = {
  credentials: "Sign-in failed. Check your email and password and confirm your email before trying again.",
  email: "Enter a valid email address.",
  "registration-input": "Use a valid adult email and confirm that your matching passwords meet the requirements.",
  "invalid-link": "This link could not be opened. Request a new link and open it in the same browser where you started.",
  "signout-failed": "We couldn’t end your session. Please try again.",
  unavailable: "Email accounts are currently unavailable.",
};

const notices: Record<string, string> = {
  "confirmation-sent": "Check your inbox. If registration can proceed, you’ll receive a confirmation link. Open it in this browser.",
  "recovery-sent": "If an account exists for that email, you’ll receive a reset link. Open it in this browser.",
  "password-updated": "Your password was updated. Sign in with your new password.",
  "signed-out": "You’re signed out.",
  confirmed: "Your email is confirmed.",
};

function formLink(mode: string, next: string) {
  return "/auth?" + new URLSearchParams({ mode, next });
}

export default async function AccountPage({ searchParams }: {
  searchParams: Promise<{ mode?: string; next?: string; status?: string }>;
}) {
  const [{ mode: modeInput, next: nextInput, status }, context] = await Promise.all([searchParams, familyContext()]);
  const next = accountNext(nextInput);
  const mode = modeInput === "register" || modeInput === "recover" ? modeInput : "signin";
  const user = context?.user;
  const demo = Boolean(user && isDemoUser(user));
  const error = status && Object.hasOwn(errors, status) ? errors[status] : undefined;
  const notice = status && Object.hasOwn(notices, status) ? notices[status] : undefined;
  const title = user && !demo ? "Your account" : mode === "register" ? "Create your account" : mode === "recover" ? "Reset your password" : "Sign in";

  return <Workspace active="account" title={title} intro="Keep your family plans, collections, and registries together.">
    {error && <p className="ak-workspace-status" role="alert">{error}</p>}
    {notice && <p className="ak-workspace-status" role="status">{notice}</p>}
    {user && !demo ? <section className="ak-panel">
      <h2>Signed in</h2>
      <p>{user.email}</p>
      <p><Link href={next}>Continue to your workspace</Link></p>
      <form action={signOutAccount}><button className="ak-secondary">Sign out</button></form>
    </section> : <>
      {!accountAuthConfigured ? <section className="ak-panel">
        <h2>Email access is unavailable</h2>
        <p><Link href="/family">Open the family demo</Link>.</p>
      </section> : <section className="ak-panel">
        <h2>{mode === "register" ? "Create a family account" : mode === "recover" ? "Request a reset link" : "Sign in with email"}</h2>
        {demo && mode !== "recover" && <p>Your email account has its own family workspace. Your current demo data stays with this demo session.</p>}
        <form action={mode === "register" ? registerAccount : mode === "recover" ? requestAccountRecovery : signInAccount}>
          <input type="hidden" name="next" value={next}/>
          <label>Email address<input type="email" name="email" autoComplete="email" maxLength={254} required/></label>
          {mode !== "recover" && <label>Password
            <input type="password" name="password" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 12 : undefined} maxLength={72} aria-describedby={mode === "register" ? "account-password-rules" : undefined} required/>
          </label>}
          {mode === "register" && <>
            <p id="account-password-rules"><small>Use at least 12 characters. Passwords support up to 72 bytes.</small></p>
            <label>Confirm password<input type="password" name="passwordConfirmation" autoComplete="new-password" minLength={12} maxLength={72} required/></label>
            <label className="ak-account-check"><input type="checkbox" name="adult" value="confirmed" required/>I am 18 or older and creating this account for myself.</label>
          </>}
          <button>{mode === "register" ? "Create account" : mode === "recover" ? "Email me a link" : "Sign in"}</button>
        </form>
        <div className="ak-account-links">
          {mode === "signin" ? <><Link href={formLink("register", next)}>Create an account</Link><Link href={formLink("recover", next)}>Forgot password?</Link></> :
            <Link href={formLink("signin", next)}>Back to sign in</Link>}
        </div>
      </section>}
      {demo && <section className="ak-panel">
        <h2>Demo session</h2>
        <p>Ending this session removes your access to this demo workspace.</p>
        <form action={signOutAccount}><button className="ak-secondary">End demo session</button></form>
      </section>}
    </>}
  </Workspace>;
}
