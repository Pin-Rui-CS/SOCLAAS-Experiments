import { notFound, redirect } from "next/navigation";
import { getProject } from "@/projects/registry";
import { isSignedIn } from "@/lib/session";
import { isPublicProject } from "@/lib/public-projects";
import { LockedProject } from "@/components/shell/LockedProject";

/*
 * What a visitor without the password sees at a gated /p/<slug>.
 *
 * Reached by the proxy's rewrite, so the browser's URL is still the project's.
 * It renders the project's name and nothing else of it: the project's own UI
 * and its APIs stay behind the gate.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getProject(slug);
  return { title: project ? `${project.name} — SoCLaaS` : "Not found" };
}

export default async function LockedPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();

  // Visited as /locked/<slug> directly, by someone who does not need it.
  if (isPublicProject(slug) || (await isSignedIn())) redirect(`/p/${slug}`);

  return <LockedProject name={project.name} />;
}
