"use client";

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL:
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
});

export async function signInWithIubGoogle(callbackURL: string = "/") {
  return authClient.signIn.social({
    provider: "google",
    callbackURL,
    additionalParams: {
      hd: "iub.edu.bd",
      prompt: "select_account",
    },
  });
}

export async function signOutUser() {
  return authClient.signOut();
}
