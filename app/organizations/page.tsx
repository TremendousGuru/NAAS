import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function OrganizationsDirectory() {
  const supabase = await createClient();
  const { data: profiles, error } = await supabase.from("organization_public_profiles")
    .select("slug,organization_name,org_type,about,logo_path,cover_path")
    .eq("is_published", true).eq("org_status", "active")
    .order("org_type").order("organization_name");
  return <main className="public-organizations">
    <header><Link href="/"><Image src="/brand/naasconnect-logo.png" alt="NAASCONNECT" width={190} height={54}/></Link>
      <nav><Link href="/login">Sign in</Link><Link href="/app">Member space</Link></nav></header>
    <section className="public-organizations-heading"><span>NAASCONNECT DIRECTORY</span><h1>Organizations</h1>
      <p>Meet the active NAAS organizations that have chosen to publish a public profile.</p></section>
    {error ? <p className="portal-inline-alert" role="alert">Organization profiles are temporarily unavailable.</p> :
      !profiles?.length ? <p className="portal-empty-inline">No public organization profiles have been published yet.</p> :
      <div className="public-organization-grid">{profiles.map(profile => {
        const logo = profile.logo_path ? "/api/organizations/media?path=" + encodeURIComponent(profile.logo_path) : null;
        const cover = profile.cover_path ? "/api/organizations/media?path=" + encodeURIComponent(profile.cover_path) : null;
        return <article key={profile.slug} style={cover ? { backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.08),rgba(0,0,0,.6)),url("${cover}")` } : undefined}>
          {logo && <img src={logo} alt="" width={68} height={68}/>}
          <small>{profile.org_type.replaceAll("_", " ")}</small><h2>{profile.organization_name}</h2>
          <p>{profile.about || "Official NAAS organization profile."}</p>
          <Link href={"/organizations/" + encodeURIComponent(profile.slug)}>View public profile</Link>
        </article>;
      })}</div>}
  </main>;
}
