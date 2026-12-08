import Link from "next/link";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { createClient } from "@/lib/supabase/server";

export const revalidate=60;
type Article={id:string;slug:string;title:string;excerpt:string;category:string;cover_image_path:string|null;published_at:string|null;created_at:string};
export default async function PublicNewsPage(){
 const supabaseUrl=process.env.NEXT_PUBLIC_SUPABASE_URL??"";
 const supabaseConfigured=Boolean(supabaseUrl)&&!/example\.supabase\.co|placeholder/i.test(supabaseUrl);
 const supabase=supabaseConfigured?await createClient():null;
 const {data:rows,error}=supabase?await supabase.from("news_articles").select("id,slug,title,excerpt,category,cover_image_path,published_at,created_at").eq("status","published").is("audience_org_id",null).order("published_at",{ascending:false}).limit(30):{data:[],error:null};
 const articles=await Promise.all(((rows??[]) as Article[]).map(async article=>{
  if(!article.cover_image_path||!supabase)return {...article,cover_url:null as string|null};
  const {data}=await supabase.storage.from("community-media").createSignedUrl(article.cover_image_path,3600);
  return {...article,cover_url:data?.signedUrl??null};
 }));
 const featured=articles[0]??null;
 return <main className="public-content-page min-h-screen bg-white text-slate-800"><PublicSiteHeader/><section className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
  <span className="text-[10px] font-extrabold tracking-[.2em] text-amber-700">NAASCONNECT · NEWSROOM</span>
  <div className="mt-5 flex flex-col gap-5 md:flex-row md:items-end md:justify-between"><div><h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">News, stories & official updates.</h1><p className="mt-5 max-w-2xl text-base leading-8 text-slate-600">Read official NAAS Nigeria announcements, features, reports and updates from across the association.</p></div><Link href="/login?mode=signup" className="inline-flex w-fit rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white">Join NAASCONNECT</Link></div>
  {error?<div className="mt-12 rounded-2xl border border-amber-200 bg-amber-50 p-7"><h2 className="text-xl font-bold">The newsroom is temporarily unavailable.</h2><p className="mt-2 text-sm text-slate-600">Please refresh this page later.</p></div>
  :!featured?<div className="mt-12 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-9"><span className="text-[10px] font-extrabold tracking-[.18em] text-amber-700">EDITORIAL UPDATES</span><h2 className="mt-3 text-2xl font-bold text-slate-900">No public articles have been published yet.</h2><p className="mt-3 max-w-xl text-sm leading-7 text-slate-600">Official news and announcements will appear here after publication by authorised NAASCONNECT administrators.</p></div>
  :<><article className="mt-12 overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 md:grid md:grid-cols-[1.05fr_.95fr]">{featured.cover_url?<img src={featured.cover_url} alt="" className="h-64 w-full object-cover md:h-full"/>:<div className="flex min-h-64 items-center justify-center bg-slate-900 text-xs font-extrabold tracking-[.2em] text-amber-300">NAASCONNECT NEWS</div>}<div className="flex flex-col justify-center p-7 sm:p-10"><span className="text-[10px] font-extrabold tracking-[.18em] text-amber-700">LATEST · {featured.category}</span><h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">{featured.title}</h2><p className="mt-4 text-sm leading-7 text-slate-600">{featured.excerpt}</p><Link href={"/news/"+featured.slug} className="mt-7 inline-flex w-fit rounded-full bg-slate-900 px-5 py-3 text-sm font-bold text-white">Read article</Link></div></article>
   <div className="mt-12 flex items-end justify-between"><div><span className="text-[10px] font-extrabold tracking-[.18em] text-amber-700">FROM THE NEWSROOM</span><h2 className="mt-2 text-2xl font-bold text-slate-900">Latest articles</h2></div><span className="text-sm text-slate-500">{articles.length} articles</span></div>
   <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{articles.slice(1).map(article=><article key={article.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">{article.cover_url?<img src={article.cover_url} alt="" className="h-44 w-full object-cover"/>:<div className="flex h-44 items-center justify-center bg-slate-900 text-xs font-extrabold tracking-[.2em] text-amber-300">NAASCONNECT</div>}<div className="p-5"><span className="text-[10px] font-extrabold uppercase tracking-[.15em] text-amber-700">{article.category}</span><h3 className="mt-2 text-xl font-bold text-slate-900">{article.title}</h3><p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">{article.excerpt}</p><Link href={"/news/"+article.slug} className="mt-5 inline-flex text-sm font-bold text-blue-800">Read article →</Link></div></article>)}</div>
  </>}
 </section></main>;
}
