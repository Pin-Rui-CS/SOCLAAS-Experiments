/**
 * Projects a visitor without the password may open.
 *
 * Read by the proxy (which lets their pages through) and by the sidebar (which
 * marks every other project as locked), so the two can never disagree. Kept as
 * bare slugs rather than a manifest flag: the proxy runs on the Edge runtime
 * and must not pull in the registry, whose manifests lazily import whole UIs.
 *
 * Making a project public here only opens its PAGE. Its API routes stay gated
 * unless they are also listed in PUBLIC_READ_APIS in src/proxy.ts.
 */
export const PUBLIC_PROJECTS: readonly string[] = ["library"];

export function isPublicProject(slug: string): boolean {
  return PUBLIC_PROJECTS.includes(slug);
}

/** Where "just browsing" sends a visitor: the first public project. */
export const BROWSE_SLUG = PUBLIC_PROJECTS[0];
