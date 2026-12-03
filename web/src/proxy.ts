import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { PUBLIC_PROJECTS } from "@/lib/public-projects";

/*
 * What a visitor WITHOUT the password may reach: read-only GETs that cost
 * nothing per request. Everything else stays gated.
 *
 * The library API is let through as a whole, but only for GET, and its
 * handler re-checks the session for the views that are not free to give
 * away (downloads) — see src/projects/library/server/handler.ts. Its POST, the
 * Discuss chat, is an LLM call and never passes this gate without a session.
 *
 * Which project pages are public is decided in src/lib/public-projects.ts, so
 * the sidebar's lock marks always agree with this gate. Deleting the library
 * project means deleting it there and its API line here.
 */
const PUBLIC_PAGES = new Set(["/", ...PUBLIC_PROJECTS.map((slug) => `/p/${slug}`)]);
const PUBLIC_READ_APIS = new Set(["/api/projects/library"]);

function isPublicRead(request: NextRequest): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const { pathname } = request.nextUrl;
  return PUBLIC_PAGES.has(pathname) || PUBLIC_READ_APIS.has(pathname);
}

/**
 * Gate every page and API route behind the shared password, except the
 * read-only views listed above.
 *
 * This exists because the gateway bills every request to a personal key. An
 * unprotected public URL is someone else spending your daily quota.
 *
 * Named `proxy` rather than `middleware`: Next 16 deprecated the older
 * convention in favour of this one.
 */
export async function proxy(request: NextRequest) {
  const secret = process.env.AUTH_SECRET;

  // Fail closed. A missing secret must not silently disable the gate.
  if (!secret) {
    return new NextResponse(
      "AUTH_SECRET is not configured. Refusing to serve without a session gate.",
      { status: 500 },
    );
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if ((await verifySessionToken(token, secret)) || isPublicRead(request)) {
    const response = NextResponse.next();
    /*
     * Safety net, not the primary control.
     *
     * `export const dynamic = "force-dynamic"` on each gated page is what
     * actually keeps them out of a shared cache — Next then sends
     * `private, no-cache, no-store, max-age=0, must-revalidate` by itself. This
     * line covers the case where a new page is added and that export is
     * forgotten: a page Next considers static is sent with
     * `s-maxage=31536000`, a year of SHARED-cache lifetime that a CDN will
     * serve to anyone, signed in or not.
     *
     * Public pages need it just as much: they render differently for a
     * signed-in viewer, so a shared cache must never hold either version.
     */
    response.headers.set("Cache-Control", "private, no-store, must-revalidate");
    return response;
  }

  // API routes get a status, not a redirect to an HTML page.
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { pathname, search } = request.nextUrl;

  /*
   * A gated project page is answered with its lock screen, in place.
   *
   * A rewrite rather than a redirect: the URL stays /p/<slug> and the page
   * keeps the site's sidebar, so a visitor without the password can still
   * walk over to the public projects instead of hitting a dead-end login
   * page. Nothing of the project is rendered — the rewrite target is a
   * separate route that knows only the project's name — and signing in there
   * refreshes this same URL, which then passes the check above.
   */
  const project = /^\/p\/([^/]+)\/?$/.exec(pathname);
  if (project && (request.method === "GET" || request.method === "HEAD")) {
    const locked = NextResponse.rewrite(new URL(`/locked/${project[1]}`, request.url));
    locked.headers.set("Cache-Control", "private, no-store, must-revalidate");
    return locked;
  }

  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);

  const redirect = NextResponse.redirect(login);
  redirect.headers.set("Cache-Control", "private, no-store, must-revalidate");
  return redirect;
}

export const config = {
  /*
   * Everything except the login page, the endpoint that issues the session, and
   * static assets. Gating `_next/static` would add a signature check to every
   * chunk and image for no benefit.
   */
  matcher: [
    "/((?!login|api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
