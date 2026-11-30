import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic="force-dynamic";
export const revalidate=0;

type Assignment={org_id:string;role:string};
type Org={id:string;parent_id:string|null;org_type:string;name:string;state_name:string|null};
type Member={user_id:string;display_name:string;email:string;phone:string|null;member_category:string|null;institution_name:string|null;course_of_study:string|null;level_of_study:string|null;state_name:string|null;profile_completed:boolean;regional_assignment_status:string;zone_id:string|null;zone_name:string|null;union_id:string|null;union_name:string|null;created_at:string};
const label=(v:string|null|undefined)=>v?v.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase()):"Not supplied";

export default async function MemberDirectoryPage({searchParams}:{searchParams:Promise<{org?:string;search?:string;category?:string;state?:string;zone?:string}>}){
 const params=await searchParams;const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)redirect("/login");
 const {data:assignmentRows,error:assignmentError}=await supabase.from("org_memberships").select("org_id,role").eq("user_id",user.id).eq("status","active");
 const assignments=((assignmentRows??[]) as Assignment[]).filter(a=>["national_admin","union_admin","zone_admin"].includes(a.role));
 if(assignmentError||!assignments.length)redirect("/app?access=restricted");
 const selected=assignments.find(a=>a.org_id===params.org)??[...assignments].sort((a,b)=>["national_admin","union_admin","zone_admin"].indexOf(a.role)-["national_admin","union_admin","zone_admin"].indexOf(b.role))[0];
 const scope=selected.org_id;
 const [orgResult,directoryResult]=await Promise.all([
  supabase.rpc("get_scoped_structure_summary",{p_org_id:scope}),
  supabase.rpc("get_scoped_profile_directory",{p_org_id:scope,p_search:params.search?.trim()||null,p_member_category:["student","non_student"].includes(params.category??"")?params.category:null,p_state_name:params.state||null,p_zone_id:params.zone||null,p_limit:100,p_offset:0})
 ]);
 const structure=(orgResult.data??[]) as Org[];
 const payload=directoryResult.data as {total_count?:number;items?:Member[];scope_type?:string}|null;
 const members=payload?.items??[];
 const count=payload?.total_count??0;
 const completed=members.filter(m=>m.profile_completed).length;
 const classified=members.filter(m=>m.regional_assignment_status==="classified").length;
 const students=members.filter(m=>m.member_category==="student").length;
 const zones=structure.filter(o=>o.org_type==="zone");
 const unions=structure.filter(o=>o.org_type==="union");
 const base="/admin/members";
 return <main className="member-app admin-leadership-page">
  <header className="member-topbar"><Link href="/admin" className="member-brand"><Image src="/brand/naasconnect-logo.png" alt="NAASCONNECT" width={190} height={54} priority style={{width:"auto",height:34}}/><b>National membership directory</b></Link><div className="member-top-actions"><span>{user.email}</span><Link href="/admin">Administration</Link></div></header>
  <div className="admin-leadership-main">
   <Link href="/admin/structure" className="admin-return-link">← Organizational structure</Link>
   <nav className="admin-portal-switcher"><Link href="/admin/structure">National structure</Link><Link href="/admin/members">Member directory</Link><Link href="/admin/onboarding">Administrator appointments</Link></nav>
   <div className="admin-page-heading"><div><div className="section-kicker">BATCH 3 · MEMBERSHIP OVERSIGHT</div><h1>Member directory</h1><p>Registered member profiles within your authorized organizational jurisdiction. Membership registration is separate from campus/church affiliation and administrator appointment.</p></div><span className="admin-scope-chip">{label(payload?.scope_type)} scope</span></div>
   {directoryResult.error&&<p className="portal-inline-alert" role="alert">The member directory could not be loaded. Check the database directory function and your active administrative scope.</p>}
   <div className="admin-metrics">
    <article><div className="metric-top"><span>Registered profiles</span></div><strong>{count}</strong><small>All member accounts in this scope</small></article>
    <article><div className="metric-top"><span>Completed profiles</span></div><strong>{completed}</strong><small>Personal and membership details supplied</small></article>
    <article><div className="metric-top"><span>Regionally classified</span></div><strong>{classified}</strong><small>Assigned to a Zone and Union</small></article>
    <article><div className="metric-top"><span>Student profiles</span></div><strong>{students}</strong><small>Student category, including incomplete setup</small></article>
   </div>
   <section className="portal-content-card">
    <div className="portal-card-heading"><span>FILTER REGISTERED MEMBERS</span><h2>Find a member</h2><p>Search by name, email or institution. Regional administrators receive only records within their permitted scope.</p></div>
    <form method="get" action={base} className="member-profile-form">
     {params.org&&<input type="hidden" name="org" value={params.org}/>}
     <label>Search<input name="search" defaultValue={params.search??""} placeholder="Name, email or institution"/></label>
     <label>Member category<select name="category" defaultValue={params.category??""}><option value="">All categories</option><option value="student">Student</option><option value="non_student">Non-student</option></select></label>
     <label>State<select name="state" defaultValue={params.state??""}><option value="">All states in scope</option>{[...new Set(members.map(m=>m.state_name).filter(Boolean) as string[])].sort().map(s=><option key={s} value={s}>{s}</option>)}</select></label>
     {zones.length>0&&<label>Zone<select name="zone" defaultValue={params.zone??""}><option value="">All Zones in scope</option>{zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label>}
     <div className="profile-submit-row"><button type="submit">Apply filters</button><Link href={base+(params.org?"?org="+params.org:"")}>Clear filters</Link></div>
    </form>
   </section>
   <section className="portal-content-card">
    <div className="portal-card-heading"><span>LIVE MEMBER RECORDS · {members.length} SHOWN</span><h2>People in this jurisdiction</h2><p>Incomplete profiles remain visible for follow-up, but cannot be treated as regionally classified candidates.</p></div>
    {directoryResult.error?<p className="portal-empty-inline">Directory data unavailable.</p>:members.length===0?<p className="portal-empty-inline">No member profiles match these filters.</p>:<div className="admin-executive-list">{members.map(m=><article key={m.user_id}><div>
      <b>{m.display_name}</b><small>{m.email}{m.phone?" · "+m.phone:""}</small>
      <small>{label(m.member_category)} · {m.profile_completed?"Profile complete":"Profile incomplete"} · {label(m.regional_assignment_status)}</small>
      <small>{m.institution_name??"Institution not confirmed"}{m.course_of_study?" · "+m.course_of_study:""}{m.level_of_study?" · Level "+m.level_of_study:""}</small>
      <small>{m.state_name??"State not confirmed"} · {m.zone_name??"Zone not assigned"} · {m.union_name??"Union not assigned"}</small>
      {m.profile_completed&&m.regional_assignment_status==="classified"&&m.email?<small><Link href={"/admin/onboarding?nominee_name="+encodeURIComponent(m.display_name)+"&nominee_email="+encodeURIComponent(m.email)}>Consider for an administrator appointment →</Link></small>:<small>Complete and verify the member's profile and regional classification before considering appointment.</small>}
     </div><span className="status-tag">{m.profile_completed&&m.regional_assignment_status==="classified"?"Classified":"Needs completion"}</span></article>)}</div>}
   </section>
   <section className="portal-content-card"><div className="portal-card-heading"><span>ADMINISTRATIVE GOVERNANCE</span><h2>Appointment from the member register</h2><p>Choose an eligible existing member above to prefill the nomination form. The usual reserved-seat, approval and secure-invitation process still applies.</p></div><div className="portal-page-footer"><Link href="/admin/onboarding">Open administrator appointments →</Link><Link href="/admin/structure">Return to regional structure →</Link></div></section>
  </div>
 </main>;
}
