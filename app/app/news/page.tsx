import Link from "next/link";
import { redirect } from "next/navigation";
import PortalSideNav from "../PortalSideNav";
import { createClient } from "@/lib/supabase/server";

export const dynamic="force-dynamic";
export const revalidate=0;
export default async function MemberNewsPage(){
 const supabase=await createClient();
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user)redirect("/login");
 const {data:articles,error:articleError}=await supabase.from("news_articles").select("id,slug,title,excerpt,body,category,cover_image_path,published_at,audience_org_id").eq("status","published").order("published_at",{ascending:false}).limit(60);
 const rows=await Promise.all((articles??[]).map(async article=>{
  if(!article.cover_image_path)return {...article,cover_url:null as string|null};
  const {data}=await supabase.storage.from("community-media").createSignedUrl(article.cover_image_path,3600);
  return {...article,cover_url:data?.signedUrl??null};
 }));
 return <main className="member-app portal-app-frame"><PortalSideNav/><div className="portal-main-column"><header className="portal-main-topbar"><span>NAASCONNECT NIGERIA <i>/</i> MEMBER SPACE</span><Link href="/app">Overview</Link></header><div className="portal-dashboard directory-shell"><header className="directory-header"><Link href="/app" className="directory-back">← Member workspace</Link><span className="directory-kicker">OFFICIAL NEWSROOM</span><h1>News & updates</h1><p>Official national updates and articles published for your membership or organisational scope. Member posts and 24-hour statuses remain in Community.</p></header>{articleError?<p className="portal-inline-alert">The newsroom could not be loaded.</p>:rows.length===0?<div className="directory-empty"><h3>No news articles yet</h3><p>Published updates will appear here.</p></div>:<div className="directory-card-grid">{rows.map(article=><article className="directory-card" key={article.id}>{article.cover_url&&<img src={article.cover_url} alt="" loading="lazy" style={{width:"100%",maxHeight:220,objectFit:"cover",borderRadius:12}}/>}<span className="directory-active-label">{article.category}</span><h3>{article.title}</h3><p className="directory-description">{article.excerpt}</p><details className="member-news-expand"><summary>Read full article</summary><div className="directory-description" style={{whiteSpace:"pre-wrap"}}>{article.body}</div></details>{article.audience_org_id===null&&<Link href={"/news/"+article.slug} className="directory-card-link">Open public article →</Link>}<div className="directory-meta"><span>{article.published_at?new Date(article.published_at).toLocaleDateString("en-NG",{dateStyle:"medium"}):"Published"}</span></div></article>)}</div>}</div></div></main>;
}
