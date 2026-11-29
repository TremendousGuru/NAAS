import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { archiveNewsArticle,publishNewsArticle } from "../actions";

export const dynamic="force-dynamic";
export const revalidate=0;

type AdminMembership={id:string;org_id:string;role:string};
type Article={id:string;slug:string;title:string;excerpt:string;category:string;status:string;audience_org_id:string|null;published_at:string|null;created_at:string};

const readable=(value:string)=>value.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export default async function AdminNewsPage({searchParams}:{searchParams:Promise<{result?:string}>}){
 const params=await searchParams;
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user) redirect("/login");
 const {data:membershipRows,error:membershipError}=await supabase.from("org_memberships").select("id,org_id,role").eq("user_id",user.id).eq("status","active");
 const admins=((membershipRows??[]) as AdminMembership[]).filter(m=>["national_admin","union_admin","zone_admin","campus_admin","church_admin"].includes(m.role));
 if(membershipError||admins.length===0) redirect("/app?access=restricted");
 const [{data:articles,error:articleError},{data:organizations}]=await Promise.all([
  supabase.from("news_articles").select("id,slug,title,excerpt,category,status,audience_org_id,published_at,created_at").order("created_at",{ascending:false}).limit(100),
  supabase.from("org_units").select("id,name,org_type").in("id",admins.map(m=>m.org_id))
 ]);
 const orgMap=new Map((organizations??[]).map(org=>[org.id,org.name]));
 const canPublishPublic=admins.some(m=>m.role==="national_admin");
 const messages:Record<string,string>={published:"Your article has been published.",draft:"Your article has been saved as a draft.",archived:"The article has been archived.",invalid:"Check the title, excerpt and article body.", "invalid-scope":"Choose an organizational scope you administer.","not-authorized":"You are not authorized to publish in that scope.","cover-invalid":"Choose a JPG, PNG or WebP cover image up to 10 MB.","cover-upload-failed":"The cover image could not be uploaded.","slug-taken":"That article URL is already in use. Choose another slug.","save-failed":"The article could not be saved. Review the details and try again.","archive-failed":"The article could not be archived."};
 return <main className="member-app admin-route-main admin-theme-multi">
  <header className="member-topbar"><Link href="/admin" className="member-brand admin-member-brand"><Image src="/brand/naasconnect-logo.png" alt="NAASCONNECT" width={190} height={54} priority style={{width:"auto",height:34}}/><b>News desk</b></Link><div className="member-top-actions"><span>{user.email}</span><form action={signOut}><button type="submit">Sign out</button></form></div></header>
  <div className="member-main">
   <Link href="/admin" className="admin-return-link">← Administration workspace</Link>
   <nav className="admin-portal-switcher"><Link href="/admin">Overview</Link><Link href="/admin/structure">National structure</Link><Link href="/admin/institution-verification">Institution verification</Link><Link href="/admin/leadership">Leadership</Link></nav>
   <header className="directory-header"><span className="directory-kicker">NAASCONNECT EDITORIAL</span><h1>News & announcements</h1><p>Publish official stories and updates separately from member posts, 24-hour statuses and event listings.</p></header>
   {params.result&&<p className={["published","draft","archived"].includes(params.result)?"portal-inline-success":"portal-inline-alert"} role="status">{messages[params.result]??"News update: "+params.result.replaceAll("-"," ")}</p>}
   <section className="portal-content-card community-composer-card">
    <div className="portal-card-heading"><span>EDITORIAL PUBLISHING</span><h2>Create an article</h2><p>National administrators can publish public articles. Union and Zone administrators can publish within the organization they administer.</p></div>
    <form action={publishNewsArticle} className="member-status-composer">
     <label>Article title<input name="title" required minLength={4} maxLength={180} placeholder="Write a clear headline"/></label>
     <label>URL slug <span className="profile-help">(optional; generated from title if blank)</span><input name="slug" maxLength={180} placeholder="e.g. national-conference-announcement"/></label>
     <label>Category<input name="category" maxLength={80} defaultValue="News" placeholder="News, Announcement, Feature, Statement"/></label>
     <label>Short summary<textarea name="excerpt" required minLength={10} maxLength={500} rows={3} placeholder="A concise summary for article cards"/></label>
     <label>Article body<textarea name="body" required minLength={20} maxLength={30000} rows={12} placeholder="Write the full article. Plain text paragraphs are supported."/></label>
     <label>Cover image (optional)<input name="cover" type="file" accept="image/jpeg,image/png,image/webp"/></label>
     <label>Publishing scope<select name="audience_org_id" defaultValue={canPublishPublic?"":admins[0]?.org_id??""} required={!canPublishPublic}>
      {canPublishPublic&&<option value="">National / Public</option>}
      {admins.filter(m=>m.role!=="national_admin").map(m=><option key={m.org_id} value={m.org_id}>{orgMap.get(m.org_id)??"Assigned organization"} · scoped article</option>)}
     </select></label>
     <label>Publishing action<select name="status" defaultValue="published"><option value="published">Publish now</option><option value="draft">Save as draft</option></select></label>
     <div><small>Published public articles appear on the public News page. Scoped articles are visible to members in the selected organization and its descendants.</small><button type="submit">Save article</button></div>
    </form>
   </section>
   <section className="portal-content-card">
    <div className="portal-card-heading"><span>EDITORIAL LIBRARY</span><h2>Articles in your scope <small>{articles?.length??0}</small></h2><p>Drafts, published articles and archived stories visible to your assigned authority.</p></div>
    {articleError?<p className="portal-inline-alert">The editorial library could not be loaded.</p>:!articles?.length?<p className="portal-empty-inline">No articles have been created yet.</p>:<div className="admin-executive-list">{(articles as Article[]).map(article=><article className="institution-verification-group" key={article.id}>
      <div><span className="directory-active-label">{readable(article.status)} · {article.category}</span><b>{article.title}</b><small>/{article.slug} · {article.audience_org_id?orgMap.get(article.audience_org_id)??"Scoped organization":"National / public"}</small><p>{article.excerpt}</p></div>
      <div>{article.status==="published"&&article.audience_org_id===null&&<Link href={"/news/"+article.slug} className="directory-card-link">Open public article →</Link>}{article.status!=="archived"&&<form action={archiveNewsArticle}><input type="hidden" name="article_id" value={article.id}/><button type="submit">Archive</button></form>}</div>
    </article>)}</div>}
   </section>
  </div>
 </main>;
}
