import Link from "next/link";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { createClient } from "@/lib/supabase/server";

export const revalidate = 60;

type PublicEvent = {
  id:string;title:string;description:string;event_mode:string;starts_at:string;ends_at:string;
  venue:string|null;meeting_url:string|null;registration_deadline:string|null;
  requires_registration:boolean;cover_media_path:string|null;
};

const formatDate=(value:string)=>new Date(value).toLocaleString("en-NG",{weekday:"short",day:"numeric",month:"long",year:"numeric",hour:"numeric",minute:"2-digit",timeZone:"Africa/Lagos"});
const readable=(value:string)=>value.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export default async function PublicEventsPage(){
  const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL??"";
  const supabaseConfigured=Boolean(supabaseUrl)&&!/example\.supabase\.co|placeholder/i.test(supabaseUrl);
  const supabase=supabaseConfigured?await createClient():null;
  const {data:rows,error}=supabase?await supabase.from("community_events")
    .select("id,title,description,event_mode,starts_at,ends_at,venue,meeting_url,registration_deadline,requires_registration,cover_media_path")
    .eq("status","published").is("audience_org_id",null)
    .gte("ends_at",new Date().toISOString()).order("starts_at",{ascending:true}).limit(24):{data:[],error:null};
  const {data:pastRows}=supabase?await supabase.from("community_events")
    .select("id,title,description,event_mode,starts_at,ends_at,venue,meeting_url,registration_deadline,requires_registration,cover_media_path")
    .eq("status","published").is("audience_org_id",null)
    .lt("ends_at",new Date().toISOString()).order("starts_at",{ascending:false}).limit(12):{data:[]};
  const events=await Promise.all(((rows??[]) as PublicEvent[]).map(async event=>{
    if(!event.cover_media_path||!supabase) return {...event,cover_url:null as string|null};
    const {data}=await supabase.storage.from("community-media").createSignedUrl(event.cover_media_path,3600);
    return {...event,cover_url:data?.signedUrl??null};
  }));
  const pastEvents=await Promise.all(((pastRows??[]) as PublicEvent[]).map(async event=>{
    if(!event.cover_media_path||!supabase)return {...event,cover_url:null as string|null};
    const {data}=await supabase.storage.from("community-media").createSignedUrl(event.cover_media_path,3600);
    return {...event,cover_url:data?.signedUrl??null};
  }));
  const featured=events[0]??null;
  return <main className="public-content-page min-h-screen bg-white text-slate-800">
    <PublicSiteHeader/>
    <section className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
      <span className="text-[10px] font-extrabold tracking-[.2em] text-amber-700">NAASCONNECT · EVENTS</span>
      <div className="mt-5 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div><h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">Be part of what is happening.</h1><p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">Discover approved national programmes, campus gatherings, worship experiences, conferences and community activities across NAAS Nigeria.</p></div>
        <Link href="/login?mode=signup" className="inline-flex shrink-0 rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white">Join NAASCONNECT</Link>
      </div>
      {error?<div className="mt-12 rounded-2xl border border-amber-200 bg-amber-50 p-7"><h2 className="text-xl font-bold text-slate-900">The public calendar is temporarily unavailable.</h2><p className="mt-2 text-sm text-slate-600">Please refresh this page later.</p></div>
      :events.length===0&&pastEvents.length===0?<div className="mt-12 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-9"><span className="text-[10px] font-extrabold tracking-[.18em] text-amber-700">PUBLIC PROGRAMME CALENDAR</span><h2 className="mt-3 text-2xl font-bold text-slate-900">No public events have been published yet.</h2><p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">Approved programmes will appear here with dates, venues, online access and registration information. Members can submit events through their workspace for review.</p><Link href="/login" className="mt-6 inline-flex text-sm font-bold text-blue-800">Member sign in →</Link></div>
      :<div className="mt-12">
        {featured&&<article className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 md:grid md:grid-cols-[1.1fr_.9fr]">
          {featured.cover_url?<img src={featured.cover_url} alt="" className="h-64 w-full object-cover md:h-full"/>:<div className="flex min-h-64 items-center justify-center bg-slate-900 p-10 text-center text-white"><span className="text-xs font-extrabold tracking-[.22em] text-amber-300">NAASCONNECT FEATURED EVENT</span></div>}
          <div className="flex flex-col justify-center p-7 sm:p-10"><span className="text-[10px] font-extrabold tracking-[.18em] text-amber-700">UP NEXT · {readable(featured.event_mode)}</span><h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{featured.title}</h2><p className="mt-4 line-clamp-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">{featured.description}</p><div className="mt-5 space-y-2 text-sm text-slate-700"><p><b>Starts:</b> {formatDate(featured.starts_at)}</p>{featured.venue&&<p><b>Venue:</b> {featured.venue}</p>}</div><Link href={"/events/"+featured.id} className="mt-7 inline-flex w-fit rounded-full bg-slate-900 px-5 py-3 text-sm font-bold text-white">View event details</Link></div>
        </article>}
        <div className="mt-12 flex items-end justify-between gap-4"><div><span className="text-[10px] font-extrabold tracking-[.18em] text-amber-700">EVENTS DIRECTORY</span><h2 className="mt-2 text-2xl font-bold text-slate-900">Upcoming programmes</h2></div><span className="text-sm text-slate-500">{events.length} events</span></div>
        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.slice(1).map(event=><article key={event.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {event.cover_url?<img src={event.cover_url} alt="" className="h-44 w-full object-cover"/>:<div className="flex h-44 items-center justify-center bg-slate-900 text-xs font-extrabold tracking-[.2em] text-amber-300">NAASCONNECT EVENT</div>}
            <div className="p-5"><span className="text-[10px] font-extrabold uppercase tracking-[.15em] text-amber-700">{readable(event.event_mode)}</span><h3 className="mt-2 text-xl font-bold text-slate-900">{event.title}</h3><p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{event.description}</p><p className="mt-4 text-xs font-semibold text-slate-700">{formatDate(event.starts_at)}</p>{event.venue&&<p className="mt-1 text-xs text-slate-500">{event.venue}</p>}<Link href={"/events/"+event.id} className="mt-5 inline-flex text-sm font-bold text-blue-800">View details →</Link></div>
          </article>)}
        </div>
        {pastEvents.length>0&&<section className="mt-14"><div><span className="text-[10px] font-extrabold tracking-[.18em] text-slate-500">FROM THE ARCHIVE</span><h2 className="mt-2 text-2xl font-bold text-slate-900">Past events</h2></div><div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{pastEvents.map(event=><article key={event.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><span className="text-[10px] font-extrabold uppercase tracking-[.15em] text-slate-500">Completed · {readable(event.event_mode)}</span><h3 className="mt-2 text-lg font-bold text-slate-900">{event.title}</h3><p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{event.description}</p><p className="mt-3 text-xs text-slate-500">{formatDate(event.starts_at)}</p><Link href={"/events/"+event.id} className="mt-4 inline-flex text-sm font-bold text-blue-800">View event details →</Link></article>)}</div></section>}
      </div>}
      <div className="mt-14 border-t border-slate-200 pt-7 text-sm text-slate-500"><Link href="/portals" className="font-bold text-blue-800">Explore NAASCONNECT portals →</Link></div>
    </section>
  </main>;
}
