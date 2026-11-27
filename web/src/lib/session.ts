import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "./auth";

/**
 * Whether this request carries a valid password session.
 *
 * The proxy lets some read-only routes through without one (see
 * PUBLIC_PAGES / PUBLIC_READ_APIS in src/proxy.ts). Any handler on such a
 * route that does something costly — an LLM call, a file download — must call
 * this itself rather than trusting that the proxy stopped the request.
 */
export async function isSignedIn(): Promise<boolean> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return false;
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value, secret);
}
