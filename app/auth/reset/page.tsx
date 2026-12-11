import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { familyClient } from "@/lib/family";
import { hasRecovery } from "@/lib/account-auth";
import { Workspace } from "../../workspace-ui";
import { updateRecoveredPassword } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Choose a new password | Actkidvities Reimagined",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage({ searchParams }: {
  searchParams: Promise<{ status?: string }>;
}) {
  const client = await familyClient();
  if (!client || !await hasRecovery(client)) redirect("/auth?mode=recover&status=invalid-link");
  const { status } = await searchParams;

  return <Workspace active="account" title="Choose a new password" intro="After updating it, sign in again with your new password.">
    <section className="ak-panel">
      <h2>New password</h2>
      {status === "password" && <p role="alert">Use matching passwords that meet the requirements.</p>}
      {status === "failed" && <p role="alert">The password couldn’t be updated. Try another password or request a new link.</p>}
      <p id="account-password-rules">Use at least 12 characters, up to 72 bytes.</p>
      <form action={updateRecoveredPassword}>
        <label>New password<input type="password" name="password" autoComplete="new-password" minLength={12} maxLength={72} aria-describedby="account-password-rules" required/></label>
        <label>Confirm new password<input type="password" name="passwordConfirmation" autoComplete="new-password" minLength={12} maxLength={72} required/></label>
        <button>Update password</button>
      </form>
    </section>
  </Workspace>;
}
