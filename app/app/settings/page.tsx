import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PortalSideNav from "../PortalSideNav";
import { updateMemberProfile } from "../actions";
import MemberProfileForm from "../MemberProfileForm";
import { changeAccountEmail, changeAccountPassword } from "./actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const securityMessages: Record<string, string> = {
  "email-pending": "A confirmation link has been sent to your new email address. Your sign-in email changes after confirmation.",
  "email-failed": "We could not start the email change. Please check the address and try again.",
  "invalid-email": "Enter a valid email address.",
  "same-email": "That is already your current email address.",
  "password-invalid": "Use a password of at least 10 characters and make sure both entries match.",
  "password-failed": "We could not update your password. Please try again.",
  "password-updated": "Your password has been updated successfully.",
};

const profileMessages: Record<string, string> = {
  "institution-request-failed": "Your profile was saved, but we could not submit the institution verification request. Please try again.",
  "institution-request-invalid": "Enter the institution name, state, category and ownership before submitting the verification request.",
  "institution-required": "Choose an approved institution or submit a not-listed institution request.",
  "institution-unavailable": "That institution is no longer available in the approved directory.",
  "regional-mapping-review": "Your region needs a mapping review. Please contact the National administrator.",
  "avatar-invalid": "Choose a JPG, PNG or WebP image up to 5 MB.",
  "avatar-upload-failed": "Your profile picture could not be uploaded. Your existing avatar was not changed.",
  "backend-not-ready": "Profile image storage is not ready yet. Your other profile details were not saved.",
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ security?: string; profile?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("display_name,phone,avatar_url,member_category,institution_id,institution_name,course_of_study,level_of_study,state_of_admission,residential_state,preferred_region_state,state_of_origin,assigned_zone_id,assigned_union_id,regional_assignment_status")
    .eq("id", user.id).maybeSingle();
  const { data: institutions } = await supabase.from("tertiary_institutions")
    .select("id,institution_code,official_name,common_name,institution_category,state_name,city_town")
    .eq("verification_status", "approved").order("state_name").order("official_name");
  const { data: institutionRequests } = await supabase.from("institution_verification_queue")
    .select("id,official_name,state_name,status,created_at").eq("submitted_by", user.id)
    .order("created_at", { ascending: false }).limit(5);

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const displayName = profile?.display_name ?? String(metadata.display_name ?? user.email?.split("@")[0] ?? "Member");
  const regionIds = [profile?.assigned_zone_id, profile?.assigned_union_id].filter(Boolean) as string[];
  const { data: regionRows } = regionIds.length
    ? await supabase.from("org_units").select("id,name,org_type").in("id", regionIds)
    : { data: [] as { id: string; name: string; org_type: string }[] };
  const regionNames = new Map((regionRows ?? []).map(item => [item.id, item.name]));

  return <main className="member-app portal-app-frame">
    <PortalSideNav/>
    <div className="portal-main-column">
      <header className="portal-main-topbar"><span>NAASCONNECT NIGERIA <i>/</i> MEMBER SPACE</span></header>
      <div className="portal-dashboard">
        <header className="portal-page-head">
          <Link href="/app">← Member overview</Link><span>MEMBER PORTAL · ACCOUNT</span>
          <h1>Settings</h1><p>Manage your personal details, sign-in email and account security.</p>
        </header>
        <section className="portal-content-card">
          <div className="portal-card-heading"><span>PROFILE</span><h2>Personal information</h2>
            <p>Keep your member information accurate. Organisation eligibility remains independently verified.</p></div>
          {profileError && <p className="portal-inline-alert" role="alert">Your profile could not be loaded. Refresh and try again.</p>}
          {params.profile === "saved" && <p className="portal-inline-success" role="status">Your profile has been updated.</p>}
          {params.profile === "institution-review" && <p className="portal-inline-success" role="status">Your institution has been submitted for verification. It will remain outside the approved directory until the Zone, Union and National reviews are complete.</p>}
          {params.profile && !["saved", "institution-review"].includes(params.profile) &&
            <p className="portal-inline-alert" role="alert">{profileMessages[params.profile] ?? "We could not save those details. Review the required fields and try again."}</p>}
          <MemberProfileForm action={updateMemberProfile} profile={profile} displayName={displayName}
            metadata={metadata} institutions={institutions ?? []} userId={user.id}/>
          {(institutionRequests ?? []).length > 0 && <div className="admin-live-scope">
            <b>Your institution verification requests</b>
            {(institutionRequests ?? []).map(request => <span key={request.id}>{request.official_name} · {request.state_name} · {request.status.replaceAll("_", " ")}</span>)}
            <small>These submissions are separate from the 98 imported pending records and follow the same Zone → Union → National review process.</small>
          </div>}
          {profile?.regional_assignment_status === "classified" ? <div className="admin-live-scope">
            <b>Your provisional regional classification</b>
            <span>{regionNames.get(profile.assigned_union_id ?? "") ?? "Union pending"} · {regionNames.get(profile.assigned_zone_id ?? "") ?? "Zone pending"}</span>
            <small>This assignment is calculated from your saved institution state (students) or preferred church region (non-students). It is not an approved campus/church membership.</small>
          </div> : profile && profile.regional_assignment_status !== "classified" &&
            <p className="portal-inline-alert">Your profile is saved, but your institution or preferred region is not yet matched to an approved regional assignment. If your institution is not in the approved directory, it remains pending review until it is verified and linked.</p>}
        </section>
        <section className="portal-content-card">
          <div className="portal-card-heading"><span>SECURITY</span><h2>Sign-in and security</h2>
            <p>Email changes require confirmation. Password changes require at least ten characters.</p></div>
          {params.security && <p className={params.security === "password-updated" ? "portal-inline-success" : "portal-inline-alert"} role="status">
            {securityMessages[params.security] ?? "Account settings updated."}</p>}
          <div className="portal-settings-grid">
            <form action={changeAccountEmail} className="member-profile-form">
              <h3>Change email address</h3>
              <label>Current email<input value={user.email ?? ""} readOnly aria-readonly="true"/></label>
              <label>New email address<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com"/></label>
              <small>A confirmation link is required before the new address becomes your sign-in email.</small>
              <div className="profile-submit-row"><button type="submit">Update email</button></div>
            </form>
            <form action={changeAccountPassword} className="member-profile-form">
              <h3>Change password</h3>
              <label>New password<input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password"/></label>
              <label>Confirm new password<input name="password_confirmation" type="password" required minLength={10} maxLength={128} autoComplete="new-password"/></label>
              <small>Use a unique password with at least ten characters.</small>
              <div className="profile-submit-row"><button type="submit">Update password</button></div>
            </form>
          </div>
        </section>
        <footer className="portal-page-footer">
          <Link href="/app/membership">Membership and organisation affiliations →</Link>
          <Link href="/app/notifications">Notifications →</Link>
        </footer>
      </div>
    </div>
  </main>;
}
