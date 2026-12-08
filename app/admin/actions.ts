"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function leadershipRedirect(formData: FormData, result: string): never {
  const scope = String(formData.get("scope") ?? "").trim();
  const safeScope = ["national", "union", "zone", "institution"].includes(scope) ? scope : "";
  redirect("/admin/leadership?result=" + result + (safeScope ? "&scope=" + safeScope : ""));
}

export async function reviewMembership(formData: FormData) {
  const membershipId = String(formData.get("membership_id") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const reviewerNotes = String(formData.get("reviewer_notes") ?? "").trim().slice(0, 1000);

  if (!UUID.test(membershipId) || !["approve", "reject"].includes(decision)) {
    redirect("/admin?review=invalid");
  }
  if (decision === "reject" && reviewerNotes.length < 10) {
    redirect("/admin?review=invalid");
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  // The transactional database RPC is the authority for organization scope,
  // self-review prevention, pending-state checks, eligibility and audit events.
  const { error } = await supabase.rpc("review_member_onboarding", {
    p_membership_id: membershipId,
    p_decision: decision,
    p_reviewer_notes: reviewerNotes || null,
  });

  if (error) redirect("/admin?review=failed");
  revalidatePath("/admin");
  revalidatePath("/app");
  redirect(`/admin?review=${decision === "approve" ? "approved" : "rejected"}`);
}

export async function reviewMembershipTransfer(formData: FormData) {
  const transferId = String(formData.get("transfer_id") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const reviewerNotes = String(formData.get("reviewer_notes") ?? "").trim().slice(0, 1000);

  if (!UUID.test(transferId) || !["approve", "reject"].includes(decision)) {
    redirect("/admin?transfer=invalid#transfers");
  }
  if (decision === "reject" && reviewerNotes.length < 10) {
    redirect("/admin?transfer=invalid#transfers");
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  // The RPC independently verifies the actor's authority over the source or
  // destination organization for the request's current review stage.
  const { error } = await supabase.rpc("review_membership_transfer", {
    p_transfer_id: transferId,
    p_decision: decision,
    p_reviewer_notes: reviewerNotes || null,
  });

  if (error) redirect("/admin?transfer=failed#transfers");
  revalidatePath("/admin");
  revalidatePath("/app");
  redirect(`/admin?transfer=${decision === "approve" ? "approved" : "rejected"}#transfers`);
}


export async function saveExecutivePortfolio(formData: FormData) {
  const orgId = String(formData.get("org_id") ?? "").trim();
  const key = String(formData.get("portfolio_key") ?? "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 50);
  const title = String(formData.get("title") ?? "").trim().slice(0, 100);
  const description = String(formData.get("description") ?? "").trim().slice(0, 1000);
  const responsibilities = String(formData.get("responsibilities") ?? "").split("\n").map(value => value.trim()).filter(Boolean).slice(0, 20);
  const displayOrder = Number.parseInt(String(formData.get("display_order") ?? "100"), 10);
  const termRaw = String(formData.get("term_duration_months") ?? "").trim();
  const termDuration = termRaw ? Number.parseInt(termRaw, 10) : null;
  const isRequired = formData.get("is_required") === "on";
  if (!UUID.test(orgId) || !/^[a-z][a-z0-9_]{1,49}$/.test(key) || title.length < 2 ||
      !Number.isInteger(displayOrder) || displayOrder < 0 || displayOrder > 10000 ||
      (termDuration !== null && (!Number.isInteger(termDuration) || termDuration < 1 || termDuration > 60))) {
    leadershipRedirect(formData, "portfolio-invalid");
  }
  if (responsibilities.some(item => item.length < 3 || item.length > 300)) {
    leadershipRedirect(formData, "portfolio-invalid");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("save_executive_portfolio", {
    p_org_id: orgId, p_portfolio_key: key, p_title: title,
    p_description: description || null, p_responsibilities: responsibilities,
    p_display_order: displayOrder, p_is_required: isRequired, p_term_duration_months: termDuration,
  });
  if (error) leadershipRedirect(formData, "portfolio-failed");
  revalidatePath("/admin/leadership");
  leadershipRedirect(formData, "portfolio-saved");
}

export async function submitLeadershipAppointment(formData: FormData) {
  const orgId = String(formData.get("org_id") ?? "").trim();
  const positionKey = String(formData.get("position_key") ?? "").trim();
  const positionTitle = String(formData.get("position_title") ?? "").trim().slice(0, 100);
  const incomingUserId = String(formData.get("incoming_user_id") ?? "").trim();
  const notes = String(formData.get("request_notes") ?? "").trim().slice(0, 1000);
  if (!UUID.test(orgId) || !/^[a-z][a-z0-9_]{1,49}$/.test(positionKey) ||
      !UUID.test(incomingUserId) || positionTitle.length < 2) {
    leadershipRedirect(formData, "appointment-invalid");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("submit_leadership_handover", {
    p_org_id: orgId, p_position_key: positionKey, p_position_title: positionTitle,
    p_incoming_user_id: incomingUserId, p_request_notes: notes || null,
  });
  if (error) leadershipRedirect(formData, "appointment-failed");
  revalidatePath("/admin/leadership");
  leadershipRedirect(formData, "appointment-submitted");
}

export async function reviewLeadershipAppointment(formData: FormData) {
  const requestId = String(formData.get("request_id") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const notes = String(formData.get("reviewer_notes") ?? "").trim().slice(0, 1000);
  if (!UUID.test(requestId) || !["approved", "rejected"].includes(decision) ||
      (decision === "rejected" && notes.length < 10)) {
    leadershipRedirect(formData, "review-invalid");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("review_leadership_handover", {
    p_request_id: requestId, p_decision: decision, p_reviewer_notes: notes || null,
  });
  if (error) leadershipRedirect(formData, "review-failed");
  revalidatePath("/admin/leadership");
  redirect("/admin/leadership?result=review-" + decision);
}

export async function setExecutiveTerm(formData: FormData) {
  const positionId = String(formData.get("position_id") ?? "").trim();
  const termEnd = String(formData.get("term_ends_at") ?? "").trim();
  const notes = String(formData.get("appointment_notes") ?? "").trim().slice(0, 1000);
  const parsed = new Date(termEnd);
  if (!UUID.test(positionId) || !termEnd || Number.isNaN(parsed.getTime())) leadershipRedirect(formData, "term-invalid");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("set_executive_term", {
    p_position_id: positionId, p_term_ends_at: parsed.toISOString(), p_appointment_notes: notes || null,
  });
  if (error) leadershipRedirect(formData, "term-failed");
  revalidatePath("/admin/leadership");
  leadershipRedirect(formData, "term-saved");
}


export async function submitAdminAppointment(formData: FormData) {
  const seatId = String(formData.get("seat_id") ?? "").trim();
  const nomineeUserId = String(formData.get("nominee_user_id") ?? "").trim();
  if (!UUID.test(seatId) || !UUID.test(nomineeUserId)) {
    redirect("/admin/onboarding?result=invalid");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("submit_admin_appointment", {
    p_seat_id: seatId, p_nominee_user_id: nomineeUserId,
  });
  if (error) {
    // Protected server logs retain the database cause; the browser receives only a safe status.
    console.error("[NAASCONNECT] submit_admin_appointment failed", {
      actorId: user.id, seatId, nomineeUserId,
      code: error.code, message: error.message, details: error.details, hint: error.hint,
    });
    redirect("/admin/onboarding?result=submit-failed");
  }
  revalidatePath("/admin/onboarding");
  redirect("/admin/onboarding?result=submitted");
}

export async function reviewAdminAppointment(formData: FormData) {
  const requestId = String(formData.get("request_id") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const notes = String(formData.get("reviewer_notes") ?? "").trim().slice(0, 1000);
  if (!UUID.test(requestId) || !["approved", "rejected"].includes(decision) ||
      (decision === "rejected" && notes.length < 10)) redirect("/admin/onboarding?result=review-invalid");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("review_admin_appointment", {
    p_request_id: requestId, p_decision: decision, p_notes: notes || null,
  });
  if (error) redirect("/admin/onboarding?result=review-failed");
  revalidatePath("/admin/onboarding");
  redirect("/admin/onboarding?result=" + (decision === "approved" ? "approved" : "rejected"));
}

export async function inviteAdminAppointee(formData: FormData) {
  const requestId = String(formData.get("request_id") ?? "").trim();
  if (!UUID.test(requestId)) redirect("/admin/onboarding?result=invite-invalid");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data, error } = await supabase.functions.invoke("admin-appointment", {
    body: { action: "invite", request_id: requestId },
  });
  if (error || !data?.ok || data.status !== "invited") {
    console.error("[NAASCONNECT] admin appointment invitation failed", {
      actorId: user.id, requestId, errorName: error?.name, errorMessage: error?.message,
      responseStatus: data?.status,
    });
    redirect("/admin/onboarding?result=invite-failed");
  }
  const { data: request, error: verificationError } = await supabase
    .from("admin_appointment_requests")
    .select("status,invited_at")
    .eq("id", requestId)
    .maybeSingle();
  if (verificationError || request?.status !== "invited" || !request.invited_at) {
    console.error("[NAASCONNECT] admin appointment invitation state verification failed", {
      actorId: user.id, requestId, code: verificationError?.code,
      message: verificationError?.message, status: request?.status,
    });
    redirect("/admin/onboarding?result=invite-failed");
  }
  revalidatePath("/admin/onboarding");
  redirect("/admin/onboarding?result=invited");
}


export async function acceptAdminInvitation(formData: FormData) {
  const requestId = String(formData.get("request_id") ?? "").trim();
  if (!UUID.test(requestId)) redirect("/login?error=Invalid%20administrator%20invitation");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  redirect("/admin/invitation/complete?request_id=" + requestId);
}

export async function completeAdminInvitation(formData: FormData) {
  const requestId = String(formData.get("request_id") ?? "").trim();
  const displayName = String(formData.get("display_name") ?? "").trim().slice(0, 120);
  const phone = String(formData.get("phone") ?? "").trim().slice(0, 32);
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("password_confirmation") ?? "");
  if (!UUID.test(requestId) || displayName.length < 2 || password.length < 12 || password !== confirmation) {
    redirect("/admin/invitation/complete?request_id=" + requestId + "&result=invalid");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user?.email) redirect("/login");
  const { data: request, error: requestError } = await supabase.from("admin_appointment_requests")
    .select("id,nominee_email,invited_user_id,status").eq("id", requestId).maybeSingle();
  if (requestError || !request || request.status !== "invited" || request.invited_user_id !== user.id ||
      request.nominee_email.toLowerCase() !== user.email.toLowerCase()) {
    redirect("/login?error=This%20invitation%20does%20not%20belong%20to%20your%20account");
  }
  const { error: passwordError } = await supabase.auth.updateUser({ password });
  if (passwordError) redirect("/admin/invitation/complete?request_id=" + requestId + "&result=password-failed");
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: user.id, display_name: displayName, phone: phone || null, profile_completed: true
  }, { onConflict: "id" });
  if (profileError) redirect("/admin/invitation/complete?request_id=" + requestId + "&result=profile-failed");
  const { data, error } = await supabase.functions.invoke("admin-appointment", {
    body: { action: "accept", request_id: requestId },
  });
  if (error || !data?.ok) redirect("/admin/invitation/complete?request_id=" + requestId + "&result=activation-failed");
  revalidatePath("/admin");
  redirect("/welcome?next=%2Fadmin");
}


export async function reviewInstitutionVerification(formData: FormData) {
  const queueId = String(formData.get("queue_id") ?? "").trim();
  const action = String(formData.get("verification_action") ?? "").trim();
  const notes = String(formData.get("reviewer_notes") ?? "").trim().slice(0, 1000);
  const allowed = [
    "start_zone_review","recommend_zone_approval","recommend_zone_rejection","return_for_information",
    "start_union_review","endorse_to_national","return_to_zone",
    "start_national_review","approve","reject","return_from_national",
  ];
  if (!UUID.test(queueId) || !allowed.includes(action) ||
      (["return_for_information","return_to_zone","reject","return_from_national"].includes(action) && notes.length < 10)) {
    redirect("/admin/institution-verification?result=invalid");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("review_institution_verification", {
    p_queue_id: queueId, p_action: action, p_notes: notes || null,
  });
  if (error) redirect("/admin/institution-verification?result=failed");
  revalidatePath("/admin/institution-verification");
  revalidatePath("/admin/structure");
  redirect("/admin/institution-verification?result=updated");
}


export async function assignInstitutionVerificationState(formData: FormData) {
  const queueId = String(formData.get("queue_id") ?? "").trim();
  const stateName = String(formData.get("state_name") ?? "").trim();
  if (!UUID.test(queueId) || stateName.length < 2 || stateName.length > 40) {
    redirect("/admin/institution-verification?result=assignment-invalid");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("assign_institution_verification_state", {
    p_queue_id: queueId, p_state_name: stateName,
  });
  if (error) redirect("/admin/institution-verification?result=assignment-failed");
  revalidatePath("/admin/institution-verification");
  redirect("/admin/institution-verification?result=assigned");
}


export async function publishNewsArticle(formData: FormData) {
  const title=String(formData.get("title")??"").trim().slice(0,180);
  const excerpt=String(formData.get("excerpt")??"").trim().slice(0,500);
  const body=String(formData.get("body")??"").trim().slice(0,30000);
  const category=String(formData.get("category")??"News").trim().slice(0,80)||"News";
  const requestedSlug=String(formData.get("slug")??"").trim().toLowerCase();
  const audienceOrgId=String(formData.get("audience_org_id")??"").trim();
  const status=String(formData.get("status")??"published");
  const cover=formData.get("cover");
  const slug=(requestedSlug||title).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,180);
  if(title.length<4||excerpt.length<10||body.length<20||!/[a-z0-9]+(?:-[a-z0-9]+)*/.test(slug)||!["draft","published"].includes(status)) redirect("/admin/news?result=invalid");
  if(audienceOrgId&&!UUID.test(audienceOrgId)) redirect("/admin/news?result=invalid-scope");
  if(cover instanceof File&&cover.size>0&&(cover.size>3*1024*1024||!["image/jpeg","image/png","image/webp"].includes(cover.type))) redirect("/admin/news?result=cover-invalid");

  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {data:memberships,error:membershipError}=await supabase.from("org_memberships").select("id,org_id,role").eq("user_id",user.id).eq("status","active");
  const adminMemberships=(memberships??[]).filter(m=>["national_admin","union_admin","zone_admin","campus_admin","church_admin"].includes(m.role));
  const canPublishPublic=adminMemberships.some(m=>m.role==="national_admin");
  if(membershipError||(!audienceOrgId&&!canPublishPublic)||(audienceOrgId&&!adminMemberships.some(m=>m.org_id===audienceOrgId))) redirect("/admin/news?result=not-authorized");

  let coverPath:string|null=null;
  if(cover instanceof File&&cover.size>0){
    const ext=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp"} as Record<string,string>)[cover.type];
    coverPath=user.id+"/news/"+crypto.randomUUID()+"."+ext;
    const {error}=await supabase.storage.from("community-media").upload(coverPath,cover,{contentType:cover.type,upsert:false});
    if(error) redirect("/admin/news?result=cover-upload-failed");
  }
  const {error}=await supabase.from("news_articles").insert({
    slug,title,excerpt,body,category,cover_image_path:coverPath,
    audience_org_id:audienceOrgId||null,author_id:user.id,status,
    published_at:status==="published"?new Date().toISOString():null,
  });
  if(error){
    if(coverPath) await supabase.storage.from("community-media").remove([coverPath]);
    redirect("/admin/news?result="+(/duplicate|unique/i.test(error.message)?"slug-taken":"save-failed"));
  }
  revalidatePath("/news");revalidatePath("/app/news");revalidatePath("/admin/news");
  redirect("/admin/news?result="+status);
}

export async function archiveNewsArticle(formData: FormData) {
  const articleId=String(formData.get("article_id")??"").trim();
  if(!UUID.test(articleId)) redirect("/admin/news?result=invalid");
  const supabase=await createClient();
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||!user) redirect("/login");
  const {error}=await supabase.from("news_articles").update({status:"archived"}).eq("id",articleId);
  if(error) redirect("/admin/news?result=archive-failed");
  revalidatePath("/news");revalidatePath("/app/news");revalidatePath("/admin/news");
  redirect("/admin/news?result=archived");
}
