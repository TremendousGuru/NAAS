import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { assignInstitutionVerificationState, reviewInstitutionVerification } from "../actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type QueueItem = {
  id: string; source_institution_code: string; official_name: string; common_name: string | null;
  institution_category: string; ownership: string; state_name: string; city_town: string | null;
  operational_status: string; reason_for_review: string; source: string | null; notes_conflicts: string | null;
  zone_org_id: string | null; union_org_id: string | null; status: string;
  zonal_decision: string | null; zonal_notes: string | null; union_decision: string | null;
  union_notes: string | null; national_decision: string | null; national_notes: string | null;
  created_at: string; submitted_by: string | null;
};
type Assignment = { org_id: string; role: string; org_units: { name: string; org_type: string } | { name: string; org_type: string }[] | null };
type Org = { id: string; name: string; org_type: string };
const readable = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());
function orgName(a: Assignment) { return Array.isArray(a.org_units) ? a.org_units[0]?.name : a.org_units?.name; }

function ActionForm({ id, action, label, needsNotes = false }: { id: string; action: string; label: string; needsNotes?: boolean }) {
  return <form action={reviewInstitutionVerification} className="institution-review-form">
    <input type="hidden" name="queue_id" value={id}/>
    <input type="hidden" name="verification_action" value={action}/>
    {needsNotes && <label><span className="sr-only">Review explanation</span><textarea name="reviewer_notes" minLength={10} maxLength={1000} required rows={2} placeholder="Explain the decision or information needed (10–1000 characters)"/></label>}
    <button type="submit">{label}</button>
  </form>;
}

function StateAssignmentForm({ id, states }: { id: string; states: string[] }) {
  return <form action={assignInstitutionVerificationState} className="institution-review-form">
    <input type="hidden" name="queue_id" value={id}/>
    <label><span className="sr-only">Confirmed institution state</span><select name="state_name" required defaultValue=""><option value="" disabled>Select verified state</option>{states.map(state => <option key={state} value={state}>{state}</option>)}</select></label>
    <button type="submit">Assign verified state</button>
  </form>;
}

function ReviewControls({ item, roles }: { item: QueueItem; roles: string[] }) {
  if (["pending_zonal_review","returned_to_zone"].includes(item.status)) return roles.some(r => ["zone_admin","union_admin","national_admin"].includes(r)) ? <ActionForm id={item.id} action="start_zone_review" label="Start Zone review"/> : null;
  if (item.status === "under_zonal_review") return roles.some(r => ["zone_admin","union_admin","national_admin"].includes(r)) ? <div className="admin-review-actions">
    <ActionForm id={item.id} action="recommend_zone_approval" label="Recommend approval"/>
    <ActionForm id={item.id} action="recommend_zone_rejection" label="Recommend rejection"/>
    <ActionForm id={item.id} action="return_for_information" label="Request information" needsNotes/>
  </div> : null;
  if (["recommended_by_zone","zone_recommended_rejection"].includes(item.status)) return roles.some(r => ["union_admin","national_admin"].includes(r)) ? <ActionForm id={item.id} action="start_union_review" label="Start Union review"/> : null;
  if (item.status === "under_union_review") return roles.some(r => ["union_admin","national_admin"].includes(r)) ? <div className="admin-review-actions">
    <ActionForm id={item.id} action="endorse_to_national" label="Endorse to National"/>
    <ActionForm id={item.id} action="return_to_zone" label="Return to Zone" needsNotes/>
  </div> : null;
  if (item.status === "submitted_to_national") return roles.includes("national_admin") ? <ActionForm id={item.id} action="start_national_review" label="Start National review"/> : null;
  if (item.status === "under_national_review") return roles.includes("national_admin") ? <div className="admin-review-actions">
    <ActionForm id={item.id} action="approve" label="Approve into directory"/>
    <ActionForm id={item.id} action="reject" label="Reject" needsNotes/>
    <ActionForm id={item.id} action="return_from_national" label="Return for further review" needsNotes/>
  </div> : null;
  return <span className="status-tag">{readable(item.status)}</span>;
}

export default async function InstitutionVerificationPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const result = typeof params.result === "string" ? params.result : "";
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: assignmentRows, error: assignmentError } = await supabase.from("org_memberships")
    .select("org_id,role,org_units(name,org_type)").eq("user_id", user.id).eq("status", "active");
  const assignments = (assignmentRows ?? []) as unknown as Assignment[];
  const authorized = assignments.filter(a => ["national_admin","union_admin","zone_admin"].includes(a.role));
  if (assignmentError || authorized.length === 0) redirect("/app?access=restricted");

  // RLS on the queue and audit tables is the actual scope boundary: National sees
  // all, Union sees its Zones, and Zone sees only its own Zone.
  const { data: rows, error } = await supabase.from("institution_verification_queue")
    .select("*").order("state_name").order("official_name");
  const allItems = (rows ?? []) as QueueItem[];
  const items = allItems.filter(item => item.source !== "member_registration");
  const memberSubmissions = allItems.filter(item => item.source === "member_registration");
  const orgIds = [...new Set(allItems.flatMap(i => [i.zone_org_id, i.union_org_id]).filter((v): v is string => Boolean(v)))];
  const { data: orgRows } = orgIds.length
    ? await supabase.from("org_units").select("id,name,org_type").in("id", orgIds)
    : { data: [] as Org[] };
  const orgMap = new Map(((orgRows ?? []) as Org[]).map(o => [o.id, o]));
  const counts = items.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1; return acc;
  }, {});
  const groups = new Map<string, QueueItem[]>();
  for (const item of items) {
    const zone = item.zone_org_id ? orgMap.get(item.zone_org_id)?.name ?? "Assigned Zone" : "Regional assignment needed";
    const key = zone + " · " + item.state_name;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const roleLabel = authorized.map(a => readable(a.role) + " · " + (orgName(a) ?? "Assigned organization")).join(" | ");
  const roles = [...new Set(authorized.map(a => a.role))];
  const { data: coverageRows } = roles.includes("national_admin")
    ? await supabase.from("org_state_coverage").select("state_name").order("state_name")
    : { data: [] as { state_name: string }[] };
  const mappedStates = (coverageRows ?? []).map(row => row.state_name);
  return <main className="member-app admin-leadership-page">
    <header className="member-topbar"><Link href="/admin" className="member-brand admin-member-brand"><Image src="/brand/naasconnect-logo.png" alt="NAASCONNECT" width={190} height={54} priority style={{width:"auto",height:34}}/><b>Institution verification</b></Link><div className="member-top-actions"><span>{user.email}</span><Link href="/app">Member space</Link></div></header>
    <div className="admin-leadership-main">
      <Link href="/admin" className="admin-return-link">← Return to administration</Link>
      <nav className="admin-portal-switcher"><Link href="/admin">Membership review</Link><Link href="/admin/structure">National structure</Link><Link href="/admin/institution-verification">Institution verification</Link></nav>
      <div className="admin-page-heading"><div><div className="section-kicker">SEPARATE REVIEW REGISTER · 98 SOURCE RECORDS</div><h1>Pending institution verification</h1><p>Institutions awaiting investigation and National approval. These records are not part of the active institution directory.</p></div><span className="admin-scope-chip">Hierarchy-scoped access</span></div>
      <div className="admin-live-scope"><b>Your active administrative authority</b><span>{roleLabel}</span><small>National Admin sees all records; Union Admin sees records within its Zones; Zonal Admin sees records assigned to its Zone. Database RLS and review RPCs enforce these boundaries.</small></div>
      {result === "updated" && <div className="directory-feedback success" role="status">The review action was recorded successfully.</div>}
      {result === "failed" && <div className="directory-feedback error" role="alert">The review action could not be completed. The record may have changed stage or be outside your authority.</div>}
      {result === "invalid" && <div className="directory-feedback error" role="alert">The submitted review action or explanation is invalid.</div>}
      {result === "assigned" && <div className="directory-feedback success" role="status">The confirmed state and existing Zone/Union mapping have been assigned.</div>}
      {(result === "assignment-failed" || result === "assignment-invalid") && <div className="directory-feedback error" role="alert">The regional assignment could not be completed. Confirm the state and your National Admin authority.</div>}
      <div className="admin-metrics">
        <article><div className="metric-top"><span>Records in your scope</span></div><strong>{items.length}</strong><small>Separate verification register</small></article>
        <article><div className="metric-top"><span>Awaiting Zone review</span></div><strong>{(counts.pending_zonal_review ?? 0) + (counts.returned_to_zone ?? 0)}</strong><small>Assigned to the relevant Zone</small></article>
        <article><div className="metric-top"><span>Awaiting National decision</span></div><strong>{(counts.submitted_to_national ?? 0) + (counts.under_national_review ?? 0)}</strong><small>After Union endorsement</small></article>
        <article><div className="metric-top"><span>Approved / rejected</span></div><strong>{(counts.approved ?? 0) + (counts.rejected ?? 0)}</strong><small>Final National decisions</small></article>
      </div>
      <section className="portal-content-card">
        <div className="portal-card-heading"><span>REGIONAL QUEUE</span><h2>Browse by Zone and state</h2><p>State placement follows the existing NAAS org_state_coverage table. Plateau remains under North-East Nigeria Zone. Records with unresolved state information are held for National assignment.</p></div>
        {error ? <p className="portal-inline-alert" role="alert">The verification register could not be loaded. No placeholder records are shown.</p> :
         items.length === 0 ? <p className="portal-empty-inline">No pending institutions are loaded for your authorized scope yet.</p> :
         <div className="admin-executive-list">{[...groups.entries()].map(([group, groupItems]) => <article key={group} className="institution-verification-group">
           <div><b>{group}</b><small>{groupItems.length} institution(s)</small>
             {groupItems.map(item => <div className="institution-verification-item" key={item.id}>
               <div><b>{item.official_name}</b><small>{item.source_institution_code} · {item.institution_category} · {item.ownership}</small><small>{item.city_town ?? "Town not supplied"} · {item.operational_status}</small><p>{item.reason_for_review}</p>{item.source && <small>Source: {item.source}</small>}{item.notes_conflicts && <small>Workbook note: {item.notes_conflicts}</small>}
                 {item.zonal_notes && <small>Zone note: {item.zonal_notes}</small>}{item.union_notes && <small>Union note: {item.union_notes}</small>}{item.national_notes && <small>National note: {item.national_notes}</small>}
               </div>
               <div><span className="status-tag">{readable(item.status)}</span>{item.status === "needs_regional_assignment" && roles.includes("national_admin") && <StateAssignmentForm id={item.id} states={mappedStates}/>}<ReviewControls item={item} roles={roles}/></div>
             </div>)}
           </div>
         </article>)}</div>}
      </section>
      <section className="portal-content-card">
        <div className="portal-card-heading"><span>MEMBER-SUBMITTED REQUESTS · SEPARATE QUEUE</span><h2>Institutions submitted by members <small>{memberSubmissions.length}</small></h2><p>These new requests are kept separate from the 98 imported source records above. Each follows the same Zone → Union → National verification chain.</p></div>
        {error ? <p className="portal-inline-alert" role="alert">Member-submitted requests could not be loaded.</p> :
         memberSubmissions.length===0 ? <p className="portal-empty-inline">No member-submitted institution requests are awaiting review in your scope.</p> :
         <div className="admin-executive-list">{memberSubmissions.map(item => {
           const zone = item.zone_org_id ? orgMap.get(item.zone_org_id)?.name ?? "Assigned Zone" : "Regional assignment needed";
           const union = item.union_org_id ? orgMap.get(item.union_org_id)?.name ?? "Assigned Union" : "Union not assigned";
           return <article className="institution-verification-group" key={item.id}>
             <div><b>{item.official_name}</b><small>{item.source_institution_code} · {item.institution_category} · {item.ownership}</small><small>{item.state_name} · {item.city_town ?? "Town not supplied"} · {zone} · {union}</small><p>{item.reason_for_review}</p></div>
             <div><span className="status-tag">{readable(item.status)}</span><ReviewControls item={item} roles={roles}/></div>
           </article>;
         })}</div>}
      </section>
      <footer className="portal-page-footer"><span>Institution verification · three-tier review</span><span>Zone investigates · Union endorses · National decides</span></footer>
    </div>
  </main>;
}
