"use server";

import { redirect } from "next/navigation";
import { familyClient } from "@/lib/family";
import { accountAuthConfigured, authOrigin, clearRecovery, hasRecovery, isDemoUser, requestRecovery } from "@/lib/account-auth";
import { accountNext, accountPassword, adultEmail } from "@/lib/account-input";

function accountResult(mode: "signin" | "register" | "recover", status: string, next = "/family"): never {
  const search = new URLSearchParams({ mode, status, next: accountNext(next) });
  redirect("/auth?" + search);
}

export async function signInAccount(form: FormData) {
  const next = accountNext(form.get("next"));
  const email = adultEmail(form.get("email"));
  const password = accountPassword(form.get("password"), false);
  const client = accountAuthConfigured && await familyClient();
  if (!client) return accountResult("signin", "unavailable", next);
  if (!email || !password) return accountResult("signin", "credentials", next);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) return accountResult("signin", "credentials", next);
  if (isDemoUser(data.user)) {
    await client.auth.signOut({ scope: "local" });
    return accountResult("signin", "credentials", next);
  }
  await clearRecovery();
  redirect(next);
}

export async function registerAccount(form: FormData) {
  const next = accountNext(form.get("next"));
  const email = adultEmail(form.get("email"));
  const password = accountPassword(form.get("password"));
  const confirmation = form.get("passwordConfirmation");
  const client = accountAuthConfigured && await familyClient();
  if (!client) return accountResult("register", "unavailable", next);
  if (!email || !password || confirmation !== password || form.get("adult") !== "confirmed") {
    return accountResult("register", "registration-input", next);
  }

  const result = await client.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: authOrigin + "/auth/callback" },
  });
  if (result.data.session) {
    await clearRecovery();
    redirect(next);
  }
  accountResult("register", "confirmation-sent", next);
}

export async function requestAccountRecovery(form: FormData) {
  const email = adultEmail(form.get("email"));
  const client = accountAuthConfigured && await familyClient();
  if (!client) return accountResult("recover", "unavailable");
  if (!email) return accountResult("recover", "email");
  await requestRecovery(email);
  await client.auth.resetPasswordForEmail(email, { redirectTo: authOrigin + "/auth/callback" });
  accountResult("recover", "recovery-sent");
}

export async function updateRecoveredPassword(form: FormData) {
  const client = accountAuthConfigured && await familyClient();
  if (!client || !await hasRecovery(client)) {
    return accountResult("recover", "invalid-link");
  }
  const password = accountPassword(form.get("password"));
  if (!password || password !== form.get("passwordConfirmation")) redirect("/auth/reset?status=password");

  const { error } = await client.auth.updateUser({ password });
  if (error) redirect("/auth/reset?status=failed");

  await clearRecovery();
  const signedOut = await client.auth.signOut({ scope: "global" });
  if (signedOut.error) await client.auth.signOut({ scope: "local" });
  accountResult("signin", "password-updated");
}

export async function signOutAccount() {
  const client = await familyClient();
  if (client) {
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) accountResult("signin", "signout-failed");
  }
  await clearRecovery();
  accountResult("signin", "signed-out");
}
