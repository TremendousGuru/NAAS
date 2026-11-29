import Link from "next/link";
import { notFound } from "next/navigation";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { createClient } from "@/lib/supabase/server";

export const revalidate=60;
const formatDate=(value:string)=>new Date(value).toLocaleDateString("en-NG",{day:"numeric",month:"long",year:"numeric"});
export default async function PublicNewsArticlePage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const supabase=await createClient();
 const {data:article}=await supabase.from("news_articles").select("id,slug,title,excerpt,body,category,cover_image_path,published_at").eq("slug",slug).eq("status","published").is("audience_org_id",null).maybeSingle();
 if(!article)notFound();
 let coverUrl:string|null=null;
 if(article.cover_image_path){const {data}=await supabase.storage.from("community-media").createSignedUrl(article.cover_image_path,3600);coverUrl=data?.signedUrl??null;}
 return <main className="min-h-screen bg-white text-slate-800"><PublicSiteHeader/><article className="mx-auto max-w-4xl px-6 py-14 sm:py-20"><Link href="/news" className="text-sm font-bold text-blue-800">← Newsroom</Link><div className="mt-8 overflow-hidden rounded-3xl border border-slate-200 bg-white">{coverUrl?<img src={coverUrl} alt="" className="max-h-[480px] w-full object-cover"/>:<div className="flex h-56 items-center justify-center bg-slate-900 text-xs font-extrabold tracking-[.2em] text-amber-300">NAASCONNECT NEWS</div>}<div className="p-7 sm:p-10"><span className="text-[10px] font-extrabold tracking-[.18em] text-amber-700">{article.category} · {article.published_at?formatDate(article.published_at):""}</span><h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">{article.title}</h1><p className="mt-5 border-l-4 border-amber-500 pl-4 text-base font-semibold leading-7 text-slate-600">{article.excerpt}</p><div className="mt-9 whitespace-pre-wrap text-sm leading-8 text-slate-700">{article.body}</div></div></div><Link href="/news" className="mt-8 inline-flex text-sm font-bold text-blue-800">← Back to all news</Link></article></main>;
}
