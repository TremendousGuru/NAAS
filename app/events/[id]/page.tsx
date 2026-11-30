import Link from "next/link";
import { notFound } from "next/navigation";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { createClient } from "@/lib/supabase/server";
import { registerForCommunityEvent } from "@/app/app/actions";

export const revalidate = 60;

const formatDate=(value:string)=>new Date(value).toLocaleString("en-NG",{weekday:"long",day:"numeric",month:"long",year:"numeric",hour:"numeric",minute:"2-digit",timeZone:"Africa/Lagos"});
const readable=(value:string)=>value.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export default async function PublicEventDetailPage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const supabase=await createClient();
  const [{data:event},{data:{user}}]=await Promise.all([
    supabase.from("community_events").select("id,title,description,event_mode,starts_at,ends_at,venue,meeting_url,registration_deadline,requires_registration,cover_media_path").eq("id",id).eq("status","published").is("audience_org_id",null).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  let profileCompleted=false;
  let hasActiveMembership=false;
  if(user){
    const [profileResult,membershipResult]=await Promise.all([
      supabase.from("profiles").select("profile_completed").eq("id",user.id).maybeSingle(),
      supabase.from("org_memberships").select("id").eq("user_id",user.id).eq("status","active").limit(1),
    ]);
    profileCompleted=profileResult.data?.profile_completed===true;
    hasActiveMembership=(membershipResult.data?.length??0)>0;
  }
  const canRegister=profileCompleted||hasActiveMembership;
  if(!event) notFound();
  let coverUrl:string|null=null;
  if(event.cover_media_path){const {data}=await supabase.storage.from("community-media").createSignedUrl(event.cover_media_path,3600);coverUrl=data?.signedUrl??null;}
  return <main className="min-h-screen bg-white text-slate-800">
    <PublicSiteHeader/>
    <article className="mx-auto max-w-4xl px-6 py-14 sm:py-20">
      <Link href="/events" className="text-sm font-bold text-blue-800">← All events</Link>
      <div className="mt-8 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50">
        {coverUrl?<img src={coverUrl} alt="" className="max-h-[460px] w-full object-cover"/>:<div className="flex h-64 items-center justify-center bg-slate-900 text-xs font-extrabold tracking-[.2em] text-amber-300">NAASCONNECT EVENT</div>}
        <div className="p-7 sm:p-10">
          <span className="text-[10px] font-extrabold tracking-[.18em] text-amber-700">{readable(event.event_mode)} · NAASCONNECT EVENT</span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">{event.title}</h1>
          <div className="mt-7 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
            <div><small className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Starts</small><p className="mt-1 text-sm font-semibold text-slate-900">{formatDate(event.starts_at)}</p></div>
            <div><small className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Ends</small><p className="mt-1 text-sm font-semibold text-slate-900">{formatDate(event.ends_at)}</p></div>
            {event.venue&&<div><small className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Venue</small><p className="mt-1 text-sm font-semibold text-slate-900">{event.venue}</p></div>}
            {event.registration_deadline&&<div><small className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Registration closes</small><p className="mt-1 text-sm font-semibold text-slate-900">{formatDate(event.registration_deadline)}</p></div>}
          </div>
          <div className="prose prose-slate mt-8 max-w-none whitespace-pre-wrap text-sm leading-8 text-slate-700">{event.description}</div>
          {event.meeting_url&&<p className="mt-6"><a href={event.meeting_url} target="_blank" rel="noreferrer" className="font-bold text-blue-800">Open online meeting link ↗</a></p>}
          <div className="mt-10 border-t border-slate-200 pt-7">
            {event.requires_registration ? user
              ? canRegister ? <form action={registerForCommunityEvent}><input type="hidden" name="event_id" value={event.id}/><button type="submit" className="rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white">Register for this event</button></form>
                : <div><Link href="/app/settings" className="inline-flex rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white">Complete your member profile</Link><p className="mt-3 text-xs text-slate-500">Your member profile must be complete before registration can be confirmed.</p></div>
              : <div><Link href="/login" className="inline-flex rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white">Sign in to register</Link><p className="mt-3 text-xs text-slate-500">You need a NAASCONNECT member account to register.</p></div>
              : <p className="text-sm font-semibold text-slate-700">Registration is not required for this event.</p>}
          </div>
        </div>
      </div>
    </article>
  </main>;
}
