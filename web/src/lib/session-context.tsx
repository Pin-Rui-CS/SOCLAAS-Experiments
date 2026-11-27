"use client";

import { createContext, useContext } from "react";

/**
 * Whether the viewer has entered the password, for the UI only.
 *
 * Set once by the (shell) layout from the session cookie. It decides what to
 * SHOW — hiding Download, Discuss and the budget chip from visitors — and is
 * never the thing that protects anything: the server checks the cookie itself
 * on every costly request.
 */
const SignedInContext = createContext(false);

export function SessionProvider({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: React.ReactNode;
}) {
  return <SignedInContext.Provider value={signedIn}>{children}</SignedInContext.Provider>;
}

export function useSignedIn(): boolean {
  return useContext(SignedInContext);
}
