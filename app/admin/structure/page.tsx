import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic="force-dynamic";
export const revalidate=0;

type StructureRow={id:string;parent_id:string|null;org_type:string;name:string;state_name:string|null;status:string;member_count:number;student_count:number;institution_count:number};
type AdminAssignment={org_id:string;role:string};
type InstitutionRecord={id:string;institution_code:string;official_name:string;common_name:string|null;institution_category:string;state_name:string;city_town:string|null;zone_org_id:string;union_org_id:string};
type StateCoverage={state_name:string;zone_org_id:string};

export default async function NationalStructurePage({searchParams}:{searchParams:Promise<{org?:string}>}){
 const params=await searchParams;
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user) redirect("/login");
 const {data:assignments,error:assignmentError}=await supabase.from("org_memberships")
  .select("org_id,role,org_units(name,org_type)").eq("user_id",user.id).eq("status","active");
 const authorized=((assignments??[]) as unknown as AdminAssignment[]).filter(a=>["national_admin","union_admin","zone_admin"].includes(a.role));
 if(assignmentError||!authorized.length) redirect("/app?access=restricted");
 const priority=(role:string)=>role==="national_admin"?0:role==="union_admin"?1:2;
 const defaultAssignment=[...authorized].sort((a,b)=>priority(a.role)-priority(b.role))[0];
 const rootOrgId=params.org??defaultAssignment.org_id;
 const {data,error}=await supabase.rpc("get_scoped_structure_summary",{p_org_id:rootOrgId});
 const rows=(data??[]) as StructureRow[];
 if(error||!rows.length) redirect("/app?access=restricted");
 const root=rows.find(r=>r.id===rootOrgId)??rows[0];
 const unions=root.org_type==="national"?rows.filter(r=>r.org_type==="union"):root.org_type==="union"?[root]:[];
 const zones=root.org_type==="zone"?[root]:rows.filter(r=>r.org_type==="zone");
 const {data:institutionRows,error:institutionError}=await supabase.from("tertiary_institutions")
  .select("id,institution_code,official_name,common_name,institution_category,state_name,city_town,zone_org_id,union_org_id")
  .eq("verification_status","approved").order("state_name").order("official_name");
 const visibleZoneIds=new Set(zones.map(z=>z.id));
 const institutions=((institutionRows??[]) as InstitutionRecord[]).filter(item=>visibleZoneIds.has(item.zone_org_id));
 const institutionsByZone=new Map(zones.map(zone=>[zone.id,institutions.filter(item=>item.zone_org_id===zone.id)]));
 const {data:coverageRows}=await supabase.from("org_state_coverage").select("state_name,zone_org_id").order("state_name");
 const statesByZone=new Map(zones.map(zone=>[zone.id,((coverageRows??[]) as StateCoverage[]).filter(item=>item.zone_org_id===zone.id).map(item=>item.state_name)]));
 const {count:pendingInstitutionCount}=await supabase.from("institution_verification_queue").select("id",{count:"exact",head:true});
 const totalMembers=zones.reduce((sum,z)=>sum+Number(z.member_count??0),0);
 const totalStudents=zones.reduce((sum,z)=>sum+Number(z.student_count??0),0);
 const totalInstitutions=zones.reduce((sum,z)=>sum+Number(z.institution_count??0),0);
 const canChooseScope=authorized.some(a=>a.role==="national_admin");
 return <main className="member-app admin-leadership-page">
  <header className="member-topbar"><Link href="/admin" className="member-brand"><Image src="/brand/naasconnect-logo.png" alt="NAASCONNECT" width={190} height={54} priority style={{width:"auto",height:34}}/><b>Organizational structure</b></Link><div className="member-top-actions"><span>{user.email}</span><Link href="/admin">Administration</Link></div></header>
  <div className="admin-leadership-main">
   <Link href="/admin" className="admin-return-link">← Return to administration</Link>
   <nav className="admin-portal-switcher"><Link href="/admin/organizations">Organizations</Link><Link href="/admin/members">Member directory</Link><Link href="/admin/onboarding">Administrator appointments</Link><Link href="/admin/structure">My organizational structure</Link></nav>
   <div className="admin-page-heading"><div><div className="section-kicker">REGIONAL DATA DIRECTORY</div><h1>{root.name}</h1><p>Live organizational hierarchy, state coverage, verified institutions and regional member distribution within your authorized scope.</p></div><span className="admin-scope-chip">{root.org_type.replaceAll("_"," ")} administrator scope</span></div>
   {canChooseScope&&<section className="portal-content-card"><div className="portal-card-heading"><span>QUICK SCOPE SWITCH</span><h2>View a Union or Zone</h2><p>National administrators can open any Union or Zone within the National hierarchy.</p></div><div className="portal-page-footer">{rows.filter(r=>r.org_type==="union"||r.org_type==="zone").map(r=><Link key={r.id} href={"/admin/structure?org="+r.id}>{r.name} →</Link>)}</div></section>}
   <div className="admin-metrics">
    <article><div className="metric-top"><span>Unions in scope</span></div><strong>{unions.length}</strong><small>Under the selected National / Union scope</small></article>
    <article><div className="metric-top"><span>Zones in scope</span></div><strong>{zones.length}</strong><small>Grouped under their parent Union</small></article>
    <article><div className="metric-top"><span>Approved tertiary institutions</span></div><strong>{totalInstitutions}</strong><small>Approved directory records classified across the existing Zones</small></article>
    <article><div className="metric-top"><span>Classified member profiles</span></div><strong>{totalMembers}</strong><small>Profiles assigned by approved state coverage</small></article>
   </div>
   <div className="admin-metrics"><article><div className="metric-top"><span>Student profiles</span></div><strong>{totalStudents}</strong><small>Classified using institution state</small></article></div>
   {unions.map(union=>{const children=zones.filter(z=>z.parent_id===union.id);return <section className="portal-content-card" key={union.id}>
    <div className="portal-card-heading"><span>UNION CONFERENCE · {children.length} ZONES · {children.reduce((sum,zone)=>sum+Number(zone.institution_count??0),0)} INSTITUTIONS</span><h2>{union.name}</h2><p>Parent: {root.org_type==="national"?root.name:"National hierarchy"} · {union.status}</p></div>
    {children.length===0?<p className="portal-empty-inline">No Zone records are attached to this Union in the current scope.</p>:<div className="admin-executive-list">{children.map(zone=><article key={zone.id}><div><b>{zone.name}</b><small>States covered: {(statesByZone.get(zone.id)??[]).join(", ")||"Not configured"}</small><small>{Number(zone.member_count??0)} classified profiles · {Number(zone.student_count??0)} students · {Number(zone.institution_count??0)} institutions</small><small><Link href={"/admin/structure?org="+zone.id}>Open Zone workspace data →</Link></small></div><span className="status-tag">{zone.status}</span></article>)}</div>}
   </section>})}
   <section className="portal-content-card">
    <div className="portal-card-heading"><span>APPROVED INSTITUTION DIRECTORY · {institutions.length} RECORDS IN SCOPE</span><h2>{root.org_type==="zone"?"Institutions assigned to this Zone":"Approved tertiary institutions by Zone"}</h2><p>Each institution is attached to its existing NAAS Zone and inherits that Zone's Union. The 98 pending-verification records remain in a separate review register.</p></div>
    {institutionError?<p className="portal-inline-alert" role="alert">The approved institution directory could not be loaded.</p>:institutions.length===0?<p className="portal-empty-inline">No approved institutions are assigned to this scope.</p>:
     <div className="admin-executive-list">{zones.map(zone=>{const zoneInstitutions=institutionsByZone.get(zone.id)??[];return <article key={zone.id}><div><b>{zone.name}</b><small>{(statesByZone.get(zone.id)??[]).join(", ")||"State coverage not configured"} · {zoneInstitutions.length} institutions</small>
       {zoneInstitutions.map(item=><div key={item.id} className="institution-verification-item"><div><b>{item.official_name}</b><small>{item.institution_code} · {item.institution_category} · {item.state_name}{item.city_town?" · "+item.city_town:""}</small>{item.common_name&&<small>Also known as: {item.common_name}</small>}</div></div>)}
     </div><span className="status-tag">{zoneInstitutions.length} records</span></article>})}</div>}
   </section>
   <section className="portal-content-card"><div className="portal-card-heading"><span>SEPARATE VERIFICATION REGISTER</span><h2>{pendingInstitutionCount??0} institutions awaiting verification</h2><p>These records are not included in the 365 approved directory. Zone review, Union endorsement and National approval remain required before any record enters the approved directory.</p></div><div className="portal-page-footer"><Link href="/admin/institution-verification">Open pending institution verification →</Link><Link href="/admin/members">Open member directory →</Link><Link href="/admin/onboarding">Invite administrators →</Link><Link href="/admin/organizations">Manage organization records →</Link></div></section>
   <footer className="portal-page-footer"><span>Live regional structure · verified administrator scope</span><span>Member counts are based on profile classification, not guessed institution data.</span></footer>
  </div>
 </main>;
}