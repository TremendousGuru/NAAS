"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const NIGERIAN_STATES = new Set(["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"]);

export async function publishTextStatus(formData: FormData) {
  const content = String(formData.get("content") ?? "").trim().slice(0, 2000);
  if (!content) redirect("/app/community?status=empty#statuses");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: profile, error: profileError } = await supabase
    .from("profiles").select("profile_completed").eq("id", user.id).maybeSingle();
  if (profileError || !profile?.profile_completed) redirect("/app/community?status=profile-required#statuses");
  const { error } = await supabase.from("community_statuses").insert({
    author_user_id: user.id, author_org_id: null, content,
  });
  if (error) redirect("/app/community?status=not-published#statuses");
  revalidatePath("/app/community");
  redirect("/app/community?status=published#statuses");
}

export async function requestMembership(formData: FormData) {
  const orgId = String(formData.get("org_id") ?? "").trim();
  if (!orgId) redirect("/app/membership?membership=invalid");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  // Eligibility is enforced by the database RPC using authoritative profile
  // fields. Never authorize from editable Auth user_metadata in this action.
  const { error } = await supabase.rpc("request_member_onboarding", { p_org_id: orgId });
  if (error) {
    const code = (error as { code?: string }).code;
    if (code === "42883" || /function .*request_member_onboarding.* does not exist/i.test(error.message)) {
      redirect("/app/membership?membership=backend-not-ready");
    }
    redirect("/app/membership?membership=not-submitted");
  }
  revalidatePath("/app");
  redirect("/app/membership?membership=submitted");
}

export async function updateMemberProfile(formData: FormData) {
  const displayName = String(formData.get("display_name") ?? "").trim().slice(0, 120);
  const phone = String(formData.get("phone") ?? "").trim().slice(0, 32);
  const category = String(formData.get("member_category") ?? "").trim();
  const institutionIdInput = String(formData.get("institution_id") ?? "").trim();
  const course = String(formData.get("course_of_study") ?? "").trim().slice(0, 120);
  const level = String(formData.get("level_of_study") ?? "").trim().slice(0, 80);
  const stateOfOrigin = String(formData.get("state_of_origin") ?? "").trim();
  const residentialState = String(formData.get("residential_state") ?? "").trim();
  const preferredRegionState = String(formData.get("preferred_region_state") ?? "").trim();
  const requestedAvatarPath = String(formData.get("avatar_path") ?? "").trim();

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const avatarPath = requestedAvatarPath || null;
  if (avatarPath && !new RegExp(`^${user.id}/[0-9a-f-]{36}\\.(jpg|png|webp)$`, "i").test(avatarPath)) {
    redirect("/app/settings?profile=avatar-invalid");
  }
  const failProfile = async (result: string): Promise<never> => {
    if (avatarPath) await supabase.storage.from("profile-avatars").remove([avatarPath]);
    redirect("/app/settings?profile=" + result);
  };
  if (displayName.length < 2 || !["student","non_student"].includes(category)) {
    return failProfile("invalid");
  }
  const avatarUrl = avatarPath
    ? supabase.storage.from("profile-avatars").getPublicUrl(avatarPath).data.publicUrl
    : null;
  let oldAvatarPath: string | null = null;
  if (avatarPath) {
    const { data: currentProfile } = await supabase.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle();
    if (currentProfile?.avatar_url) {
      const marker = "/storage/v1/object/public/profile-avatars/";
      const markerIndex = currentProfile.avatar_url.indexOf(marker);
      if (markerIndex >= 0) {
        const path = decodeURIComponent(currentProfile.avatar_url.slice(markerIndex + marker.length));
        if (path.startsWith(`${user.id}/`)) oldAvatarPath = path;
      }
    }
  }
  if (category === "student" && institutionIdInput === "not_listed") {
    const institutionName = String(formData.get("institution_name") ?? "").trim().slice(0, 240);
    const institutionState = String(formData.get("institution_state") ?? "").trim();
    const institutionCategory = String(formData.get("institution_category") ?? "").trim().slice(0, 120);
    const institutionOwnership = String(formData.get("institution_ownership") ?? "").trim().slice(0, 120);
    const institutionCity = String(formData.get("institution_city") ?? "").trim().slice(0, 120);
    const reason = String(formData.get("institution_request_reason") ?? "").trim().slice(0, 1000);
    if (institutionName.length < 2 || !NIGERIAN_STATES.has(institutionState) || !institutionCategory || !institutionOwnership) {
      return failProfile("institution-request-invalid");
    }
    const { error: profileError } = await supabase.from("profiles").upsert({
      id: user.id,
      display_name: displayName,
      phone: phone || null,
      member_category: "student",
      institution_id: null,
      institution_name: institutionName,
      course_of_study: course || null,
      level_of_study: level || null,
      state_of_origin: stateOfOrigin || null,
      residential_state: null,
      preferred_region_state: null,
      ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
    }, { onConflict: "id" });
    if (profileError) {
      return failProfile("not-saved");
    }
    if (oldAvatarPath) await supabase.storage.from("profile-avatars").remove([oldAvatarPath]);
    const { error: requestError } = await supabase.rpc("submit_member_institution_request", {
      p_official_name: institutionName,
      p_institution_category: institutionCategory,
      p_ownership: institutionOwnership,
      p_state_name: institutionState,
      p_city_town: institutionCity || null,
      p_reason: reason || null,
    });
    if (requestError) redirect("/app/settings?profile=institution-request-failed");
    revalidatePath("/app");
    revalidatePath("/app/settings");
    revalidatePath("/admin/institution-verification");
    redirect("/app/settings?profile=institution-review");
  }

  if (category === "student") {
    if (!uuid.test(institutionIdInput)) return failProfile("institution-required");
    const { data: institution, error: institutionError } = await supabase
      .from("tertiary_institutions")
      .select("id,official_name,state_name,zone_org_id,union_org_id")
      .eq("id", institutionIdInput)
      .eq("verification_status", "approved")
      .maybeSingle();
    if (institutionError || !institution) return failProfile("institution-unavailable");
    const { data: coverage, error: coverageError } = await supabase
      .from("org_state_coverage")
      .select("zone_org_id,union_org_id")
      .eq("state_name", institution.state_name)
      .maybeSingle();
    if (coverageError || !coverage || coverage.zone_org_id !== institution.zone_org_id || coverage.union_org_id !== institution.union_org_id) {
      return failProfile("regional-mapping-review");
    }
  } else {
    if (!NIGERIAN_STATES.has(residentialState) || !NIGERIAN_STATES.has(preferredRegionState)) {
      return failProfile("region-required");
    }
    const { data: coverage, error: coverageError } = await supabase
      .from("org_state_coverage")
      .select("zone_org_id,union_org_id")
      .eq("state_name", preferredRegionState)
      .maybeSingle();
    if (coverageError || !coverage?.zone_org_id || !coverage?.union_org_id) {
      return failProfile("regional-mapping-review");
    }
  }

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    display_name: displayName,
    phone: phone || null,
    member_category: category,
    institution_id: category === "student" ? institutionIdInput : null,
    institution_name: null,
    course_of_study: category === "student" ? course || null : null,
    level_of_study: category === "student" ? level || null : null,
    state_of_origin: stateOfOrigin || null,
    residential_state: category === "non_student" ? residentialState : null,
    preferred_region_state: category === "non_student" ? preferredRegionState : null,
    ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
  }, { onConflict: "id" });
  if (error) {
    if (avatarPath) await supabase.storage.from("profile-avatars").remove([avatarPath]);
    if (/column .* does not exist|schema cache/i.test(error.message)) redirect("/app/settings?profile=backend-not-ready");
    redirect("/app/settings?profile=not-saved");
  }
  if (oldAvatarPath) await supabase.storage.from("profile-avatars").remove([oldAvatarPath]);
  revalidatePath("/app");
  revalidatePath("/app/settings");
  redirect("/app/settings?profile=saved");
}

export async function requestMembershipTransfer(formData: FormData) {
  const sourceMembershipId = String(formData.get("source_membership_id") ?? "").trim();
  const destinationOrgId = String(formData.get("destination_org_id") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 1000);
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(sourceMembershipId) || !uuid.test(destinationOrgId) || reason.length < 10) {
    redirect("/app/membership?transfer=invalid");
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  // RLS validates ownership, active source membership, eligible organization
  // types and active destination. The database also rejects same-org transfers.
  const { data: source, error: sourceError } = await supabase
    .from("org_memberships")
    .select("id,org_id,status,org_units(org_type)")
    .eq("id", sourceMembershipId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();
  if (sourceError || !source) redirect("/app/membership?transfer=source-unavailable");
  if (source.org_id === destinationOrgId) redirect("/app/membership?transfer=same-organization");

  const { error } = await supabase.from("membership_transfer_requests").insert({
    user_id: user.id,
    source_membership_id: source.id,
    source_org_id: source.org_id,
    destination_org_id: destinationOrgId,
    reason,
  });
  if (error) redirect("/app/membership?transfer=not-submitted");
  revalidatePath("/app");
  redirect("/app/membership?transfer=submitted");
}

export async function cancelMembershipTransfer(formData: FormData) {
  const transferId = String(formData.get("transfer_id") ?? "").trim();
  const reason = String(formData.get("cancellation_reason") ?? "").trim().slice(0, 1000);
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
  if (!uuid.test(transferId) || reason.length < 10) redirect("/app/membership?transfer=cancel-invalid");

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { error } = await supabase.rpc("cancel_membership_transfer", {
    p_transfer_id: transferId,
    p_cancellation_reason: reason,
  });
  if (error) redirect("/app/membership?transfer=cancel-failed");
  revalidatePath("/app");
  redirect("/app/membership?transfer=cancelled");
}

export async function publishCommunityStatus(formData: FormData) {
  const content = String(formData.get("content") ?? "").trim().slice(0, 2000);
  const mediaUrlRaw = String(formData.get("media_url") ?? "").trim();
  const orgId = String(formData.get("author_org_id") ?? "").trim();
  const mediaFile = formData.get("media");
  let mediaUrl: string | null = null;
  if (mediaFile instanceof File && mediaFile.size > 3 * 1024 * 1024) redirect("/app/community?status=media-too-large");
  if (mediaFile instanceof File && mediaFile.size > 0 && !["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm"].includes(mediaFile.type)) redirect("/app/community?status=media-invalid");
  if (mediaUrlRaw && mediaFile instanceof File && mediaFile.size > 0) redirect("/app/community?status=choose-one-media");
  if (!content && !mediaUrlRaw && !(mediaFile instanceof File && mediaFile.size > 0)) redirect("/app/community?status=empty");
  if (mediaUrlRaw) {
    try {
      const parsed = new URL(mediaUrlRaw);
      if (parsed.protocol !== "https:" || mediaUrlRaw.length > 2048) throw new Error("Invalid media URL");
      mediaUrl = parsed.toString();
    } catch { redirect("/app/community?status=invalid-media"); }
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  if (!orgId) {
    const { data: profile, error: profileError } = await supabase.from("profiles").select("profile_completed").eq("id", user.id).maybeSingle();
    if (profileError || !profile?.profile_completed) redirect("/app/community?status=profile-required");
  }

  let mediaPath: string | null = null;
  if (mediaFile instanceof File && mediaFile.size > 0) {
    const extension = ({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","video/mp4":"mp4","video/webm":"webm" } as Record<string,string>)[mediaFile.type];
    mediaPath = user.id + "/statuses/" + crypto.randomUUID() + "." + extension;
    const { error: uploadError } = await supabase.storage.from("community-media").upload(mediaPath, mediaFile, { contentType: mediaFile.type, upsert: false });
    if (uploadError) redirect("/app/community?status=media-upload-failed");
  }

  const { error } = await supabase.from("community_statuses").insert({
    author_user_id: user.id,
    author_org_id: orgId || null,
    content,
    media_url: mediaUrl,
    media_path: mediaPath,
  });
  if (error) {
    if (mediaPath) await supabase.storage.from("community-media").remove([mediaPath]);
    redirect("/app/community?status=not-published");
  }
  revalidatePath("/app"); revalidatePath("/app/community");
  redirect("/app/community?status=published");
}

export async function deleteCommunityStatus(formData: FormData) {
  const statusId = String(formData.get("status_id") ?? "").trim();
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(statusId)) redirect("/app/community?status=invalid-delete");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: status } = await supabase.from("community_statuses").select("media_path").eq("id",statusId).eq("author_user_id",user.id).maybeSingle();
  const { error } = await supabase.from("community_statuses").delete().eq("id", statusId);
  if (error) redirect("/app/community?status=delete-failed");
  if (status?.media_path) await supabase.storage.from("community-media").remove([status.media_path]);
  revalidatePath("/app"); revalidatePath("/app/community");
  redirect("/app/community?status=deleted");
}


export async function publishCommunityPost(formData: FormData) {
  const content = String(formData.get("content") ?? "").trim().slice(0, 5000);
  const titleRaw = String(formData.get("title") ?? "").trim().slice(0, 160);
  const orgId = String(formData.get("author_org_id") ?? "").trim();
  const mediaFile = formData.get("media");
  if (content.length < 1) redirect("/app/community?feed=empty");
  if (mediaFile instanceof File && mediaFile.size > 3 * 1024 * 1024) redirect("/app/community?feed=media-too-large");
  if (mediaFile instanceof File && mediaFile.size > 0 && !["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm"].includes(mediaFile.type)) redirect("/app/community?feed=media-invalid");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  if (orgId) {
    if (titleRaw.length < 3) redirect("/app/community?feed=title-required");
    const { data: assignment, error: assignmentError } = await supabase
      .from("org_memberships").select("id").eq("user_id", user.id).eq("org_id", orgId)
      .eq("status", "active")
      .in("role", ["national_admin","union_admin","zone_admin","campus_admin","church_admin"])
      .maybeSingle();
    if (assignmentError || !assignment) redirect("/app/community?feed=not-authorized");
  } else {
    const { data: profile, error: profileError } = await supabase.from("profiles")
      .select("profile_completed").eq("id", user.id).maybeSingle();
    if (profileError || !profile?.profile_completed) redirect("/app/community?feed=profile-required");
  }

  let mediaPath: string | null = null;
  if (mediaFile instanceof File && mediaFile.size > 0) {
    const extension = ({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","video/mp4":"mp4","video/webm":"webm" } as Record<string,string>)[mediaFile.type];
    mediaPath = user.id + "/posts/" + crypto.randomUUID() + "." + extension;
    const { error: uploadError } = await supabase.storage.from("community-media").upload(mediaPath, mediaFile, { contentType: mediaFile.type, upsert: false });
    if (uploadError) redirect("/app/community?feed=media-upload-failed");
  }

  const row: any = orgId ? {
    author_user_id:user.id, author_org_id:orgId, audience_org_id:orgId,
    post_type:"announcement", title:titleRaw, content, media_path:mediaPath, status:"published",
  } : {
    author_user_id:user.id, author_org_id:null, audience_org_id:null,
    post_type:"member_post", title:null, content, media_path:mediaPath, status:"published",
  };
  const { error } = await supabase.from("community_posts").insert(row);
  if (error) {
    if (mediaPath) await supabase.storage.from("community-media").remove([mediaPath]);
    redirect("/app/community?feed=not-published");
  }
  revalidatePath("/app/community");
  redirect("/app/community?feed=published");
}

export async function reportCommunityPost(formData: FormData) {
  const postId = String(formData.get("post_id") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  const details = String(formData.get("details") ?? "").trim().slice(0, 1000);
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const reasons = ["spam", "harassment", "hate_or_abuse", "misinformation", "inappropriate", "other"];
  if (!uuid.test(postId) || !reasons.includes(reason)) redirect("/app/community?report=invalid");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const hourSince = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const daySince = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [hourCount, dayCount] = await Promise.all([
    supabase.from("community_post_reports").select("id", { count: "exact", head: true })
      .eq("reporter_user_id", user.id).gte("created_at", hourSince),
    supabase.from("community_post_reports").select("id", { count: "exact", head: true })
      .eq("reporter_user_id", user.id).gte("created_at", daySince),
  ]);
  // Fail closed if the abuse-check query cannot be evaluated.
  if (hourCount.error || dayCount.error) redirect("/app/community?report=not-submitted");
  if ((hourCount.count ?? 0) >= 5 || (dayCount.count ?? 0) >= 20) {
    redirect("/app/community?report=rate-limited");
  }
  const { error } = await supabase.from("community_post_reports").insert({
    post_id: postId,
    reporter_user_id: user.id,
    reason,
    details: details || null,
  });
  if (error) redirect("/app/community?report=not-submitted");
  revalidatePath("/app/community");
  redirect("/app/community?report=submitted");
}


export async function reviewCommunityPostReport(formData: FormData) {
  const reportId = String(formData.get("report_id") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const reviewNoteRaw = String(formData.get("review_note") ?? "").trim();
  const reviewNote = reviewNoteRaw || null;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(reportId) || !["reviewing", "resolved", "dismissed"].includes(status) ||
      (reviewNote !== null && (reviewNote.length < 10 || reviewNote.length > 1000))) {
    redirect("/app/community?moderation=invalid");
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  // RLS is the authority for review scope: only reports on organization
  // posts within the current administrator's assigned scope can be updated.
  const { data, error } = await supabase.from("community_post_reports").update({
    status, reviewer_user_id: user.id, review_note: reviewNote,
    reviewed_at: new Date().toISOString(),
  }).eq("id", reportId).select("id").maybeSingle();

  if (error || !data) redirect("/app/community?moderation=not-authorized");
  revalidatePath("/app/community");
  redirect("/app/community?moderation=updated");
}


export async function reviewGlobalCommunityPostReport(formData: FormData) {
  const reportId=String(formData.get("report_id")??"").trim();
  const status=String(formData.get("status")??"").trim();
  const note=String(formData.get("review_note")??"").trim();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reportId) ||
     !["reviewing","resolved","dismissed"].includes(status) || (note.length>0&&(note.length<10||note.length>1000))) {
    redirect("/app/community?global_moderation=invalid");
  }
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {data,error}=await supabase.functions.invoke("community-moderation",{
    body:{action:"review",report_id:reportId,status,review_note:note||null}
  });
  if(error||!data?.ok) redirect("/app/community?global_moderation=failed");
  revalidatePath("/app/community");
  redirect("/app/community?global_moderation=reviewed");
}

export async function hideGlobalCommunityPost(formData: FormData) {
  const reportId=String(formData.get("report_id")??"").trim();
  const postId=String(formData.get("post_id")??"").trim();
  const note=String(formData.get("review_note")??"").trim();
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if(!uuid.test(reportId)||!uuid.test(postId)||note.length<10||note.length>1000) {
    redirect("/app/community?global_moderation=invalid");
  }
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {data,error}=await supabase.functions.invoke("community-moderation",{
    body:{action:"hide_post",report_id:reportId,post_id:postId,review_note:note}
  });
  if(error||!data?.ok) redirect("/app/community?global_moderation=failed");
  revalidatePath("/app/community");
  redirect("/app/community?global_moderation=hidden");
}


export async function createCommunityEvent(formData: FormData) {
  const title=String(formData.get("title")??"").trim().slice(0,180);
  const description=String(formData.get("description")??"").trim().slice(0,8000);
  const mode=String(formData.get("event_mode")??"in_person");
  const startsRaw=String(formData.get("starts_at")??"");
  const endsRaw=String(formData.get("ends_at")??"");
  const venue=String(formData.get("venue")??"").trim().slice(0,240);
  const meetingUrlRaw=String(formData.get("meeting_url")??"").trim();
  const deadlineRaw=String(formData.get("registration_deadline")??"");
  const capacityRaw=String(formData.get("capacity")??"").trim();
  const organizerOrgId=String(formData.get("organizer_org_id")??"").trim();
  const requiresRegistration=formData.get("requires_registration")==="on";
  const cover=formData.get("cover");
  const startsAt=new Date(startsRaw.length===16?startsRaw+":00+01:00":startsRaw), endsAt=new Date(endsRaw.length===16?endsRaw+":00+01:00":endsRaw);
  const deadlineDate=deadlineRaw?new Date(deadlineRaw.length===16?deadlineRaw+":00+01:00":deadlineRaw):null;
  if(title.length<4||description.length<10||!["in_person","online","hybrid"].includes(mode)||!startsRaw||!endsRaw||!Number.isFinite(startsAt.getTime())||!Number.isFinite(endsAt.getTime())||startsAt<=new Date()||endsAt<=startsAt||(deadlineRaw&&(!deadlineDate||!Number.isFinite(deadlineDate.getTime())||deadlineDate>startsAt))) redirect("/app/events?result=invalid");
  if(mode!=="online"&&!venue) redirect("/app/events?result=venue-required");
  let meetingUrl:string|null=null;
  if(mode!=="in_person") { try { const u=new URL(meetingUrlRaw); if(u.protocol!=="https:") throw new Error(); meetingUrl=u.toString(); } catch { redirect("/app/events?result=meeting-link-required"); } }
  const capacity=capacityRaw?Number(capacityRaw):null;
  if(capacity!==null&&(!Number.isInteger(capacity)||capacity<1||capacity>100000)) redirect("/app/events?result=invalid");
  if(cover instanceof File&&cover.size>0&&(cover.size>3*1024*1024||!["image/jpeg","image/png","image/webp"].includes(cover.type))) redirect("/app/events?result=cover-invalid");
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const [membershipResult,profileResult]=await Promise.all([
    supabase.from("org_memberships").select("id,org_id,role").eq("user_id",user.id).eq("status","active"),
    supabase.from("profiles").select("profile_completed").eq("id",user.id).maybeSingle(),
  ]);
  const memberships=membershipResult.data??[];
  if((membershipResult.error||memberships.length===0)&&profileResult.data?.profile_completed!==true) redirect("/app/events?result=profile-required");
  if(organizerOrgId&&!memberships.some(m=>m.org_id===organizerOrgId&&["national_admin","union_admin","zone_admin","campus_admin","church_admin"].includes(m.role))) redirect("/app/events?result=not-authorized");
  let coverPath:string|null=null;
  if(cover instanceof File&&cover.size>0) {
    const ext=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"} as Record<string,string>)[cover.type];
    coverPath=user.id+"/events/"+crypto.randomUUID()+"."+ext;
    const {error}=await supabase.storage.from("community-media").upload(coverPath,cover,{contentType:cover.type,upsert:false});
    if(error) redirect("/app/events?result=cover-upload-failed");
  }
  const {data:createdEvent,error}=await supabase.from("community_events").insert({
    created_by:user.id,organizer_org_id:organizerOrgId||null,audience_org_id:organizerOrgId||null,
    title,description,event_mode:mode,starts_at:startsAt.toISOString(),ends_at:endsAt.toISOString(),
    timezone:"Africa/Lagos",venue:venue||null,meeting_url:meetingUrl,
    registration_deadline:deadlineDate?deadlineDate.toISOString():null,
    capacity,requires_registration:requiresRegistration,cover_media_path:coverPath,status:"pending",
  }).select("id").single();
  if(error||!createdEvent) {
    if(coverPath) await supabase.storage.from("community-media").remove([coverPath]);
    redirect("/app/events?result=not-created");
  }
  // National administrators are the final authority and may publish their own
  // National-organized events immediately; lower-level organization events
  // remain pending for the parent administrator's review.
  if(organizerOrgId&&memberships.some(m=>m.org_id===organizerOrgId&&m.role==="national_admin")) {
    const {error:publishError}=await supabase.from("community_events").update({
      status:"published",reviewed_by:user.id,reviewed_at:new Date().toISOString(),published_at:new Date().toISOString(),
    }).eq("id",createdEvent.id);
    if(publishError) redirect("/app/events?result=not-created");
  }
  revalidatePath("/app/events");
  redirect("/app/events?result=submitted");
}

export async function reviewCommunityEvent(formData:FormData) {
  const eventId=String(formData.get("event_id")??"").trim();
  const decision=String(formData.get("decision")??"").trim();
  const note=String(formData.get("review_note")??"").trim().slice(0,1000);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)||!["published","rejected","cancelled"].includes(decision)||(decision!=="published"&&note.length<10)) redirect("/app/events?result=review-invalid");
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {data,error}=await supabase.from("community_events").update({
    status:decision,reviewed_by:user.id,reviewed_at:new Date().toISOString(),review_note:note||null,
    published_at:decision==="published"?new Date().toISOString():null,
  }).eq("id",eventId).eq("status","pending").select("id").maybeSingle();
  if(error||!data) redirect("/app/events?result=review-failed");
  revalidatePath("/app/events"); revalidatePath("/app/notifications");
  redirect("/app/events?result=reviewed");
}

export async function registerForCommunityEvent(formData:FormData) {
  const eventId=String(formData.get("event_id")??"").trim();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)) redirect("/app/events?result=invalid");
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {error}=await supabase.rpc("register_for_event",{p_event_id:eventId});
  if(error) {
    if(error.message.toLowerCase().includes("complete your member profile")) redirect("/app/events?result=profile-required");
    redirect("/app/events?result=registration-failed");
  }
  revalidatePath("/app/events"); revalidatePath("/app/notifications");
  redirect("/app/events?result=registered");
}

export async function markUserNotificationRead(formData:FormData) {
  const notificationId=String(formData.get("notification_id")??"").trim();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) redirect("/app/notifications?result=invalid");
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {error}=await supabase.from("user_notifications").update({read_at:new Date().toISOString()}).eq("id",notificationId).eq("user_id",user.id);
  if(error) redirect("/app/notifications?result=failed");
  revalidatePath("/app/notifications");
  redirect("/app/notifications?result=read");
}
