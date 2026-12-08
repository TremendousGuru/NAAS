import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OrganizationPublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: profile, error } = await supabase.from("organization_public_profiles")
    .select("slug,organization_name,org_type,about,contact_email,website_url,whatsapp_url,logo_path,cover_path")
    .eq("slug", slug).eq("is_published", true).eq("org_status", "active").maybeSingle();
  if (error || !profile) notFound();
  const logo = profile.logo_path ? "/api/organizations/media?path=" + encodeURIComponent(profile.logo_path) : null;
  const cover = profile.cover_path ? "/api/organizations/media?path=" + encodeURIComponent(profile.cover_path) : null;
  return <main className="public-organization-profile">
    <header><Link href="/organizations">← All organizations</Link><Link href="/login">Sign in</Link></header>
    {cover && <div className="public-organization-cover" style={{ backgroundImage: `url("${cover}")` }}/>}
    <article>
      {logo && <img src={logo} alt={`${profile.organization_name} logo`} width={96} height={96}/>}
      <span>{profile.org_type.replaceAll("_", " ")}</span><h1>{profile.organization_name}</h1>
      <p>{profile.about || "Official NAAS organization profile."}</p>
      <nav aria-label="Organization contact links">
        {profile.contact_email && <a href={"mailto:" + profile.contact_email}>Email</a>}
        {profile.website_url && <a href={profile.website_url} target="_blank" rel="noreferrer">Website</a>}
        {profile.whatsapp_url && <a href={profile.whatsapp_url} target="_blank" rel="noreferrer">WhatsApp</a>}
      </nav>
    </article>
  </main>;
}
