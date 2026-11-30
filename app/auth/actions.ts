"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const safeText = (value: FormDataEntryValue | null, max = 160) =>
  String(value ?? "").trim().slice(0, max);

export async function signIn(formData: FormData) {
  const email = safeText(formData.get("email"), 254).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const portal = safeText(formData.get("portal"), 24);
  const destinations: Record<string, { roles: string[]; orgTypes: string[]; scope: string }> = {
    national: { roles: ["national_admin"], orgTypes: ["national"], scope: "national" },
    union: { roles: ["union_admin"], orgTypes: ["union"], scope: "union" },
    zone: { roles: ["zone_admin"], orgTypes: ["zone"], scope: "zone" },
    institution: { roles: ["campus_admin", "church_admin"], orgTypes: ["campus", "church"], scope: "institution" },
    member: { roles: ["member", "church_member"], orgTypes: ["campus", "church"], scope: "member" },
  };
  const selected = destinations[portal];
  const fail = (message: string): never => redirect("/login?portal=" + (selected ? portal : "member") + "&error=" + encodeURIComponent(message));
  if (!email || !password) fail("Enter your email address and password.");
  if (!selected) fail("Choose the correct portal before signing in.");

  const supabase = await createClient();
  // A portal switch is a fresh authentication boundary: never carry a prior member/admin session across entry points.
  await supabase.auth.signOut();
  const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
  if (authError) fail("These credentials are not valid for this portal. Check your details and use the correct entry point.");

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  const verifiedUserId = user?.id;
  if (userError || !verifiedUserId) {
    await supabase.auth.signOut();
    redirect("/login?portal=" + portal + "&error=We%20could%20not%20verify%20this%20account.%20Please%20sign%20in%20again.");
  }

  const selectedZoneSlug = safeText(formData.get("org_slug"), 64).toLowerCase();
  if (portal === "zone" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(selectedZoneSlug)) {
    await supabase.auth.signOut();
    fail("Select the Zone assigned to your administrator account before signing in.");
  }

  // Member registration creates a profile first; organisation membership is a
  // separate approval workflow. Do not require an already-active membership
  // merely to enter the member workspace and submit that first request.
  if (portal === "member") {
    const [profileResult, adminResult] = await Promise.all([
      supabase.from("profiles").select("id").eq("id", verifiedUserId).maybeSingle(),
      supabase.from("org_memberships").select("id").eq("user_id", verifiedUserId)
        .eq("status", "active")
        .in("role", ["national_admin", "union_admin", "zone_admin", "campus_admin", "church_admin"])
        .limit(1),
    ]);
    if (profileResult.error || !profileResult.data || adminResult.error || (adminResult.data ?? []).length > 0) {
      await supabase.auth.signOut();
      fail("This account is not eligible for the member portal. Use the administrator portal assigned to your account.");
    }
    redirect("/welcome?next=%2Fapp");
  }

  const { data: assignments, error: assignmentError } = await supabase
    .from("org_memberships")
    .select("id,org_id,role,org_units(name,org_type,slug)")
    .eq("user_id", verifiedUserId)
    .eq("status", "active")
    .in("role", selected.roles);

  const validAssignments = (assignments ?? []).filter((item) => {
    const org = Array.isArray(item.org_units) ? item.org_units[0] : item.org_units;
    const matchesType = selected.orgTypes.includes(org?.org_type ?? "");
    const matchesZone = portal !== "zone" || org?.slug === selectedZoneSlug;
    return matchesType && matchesZone;
  });

  if (assignmentError || validAssignments.length === 0) {
    await supabase.auth.signOut();
    fail(portal === "zone"
      ? "These credentials do not have an active administrator assignment for the selected Zone."
      : "This account does not have an active assignment for the selected portal. Other NAASCONNECT accounts or roles cannot be used here.");
  }

  if (validAssignments.length === 1) {
    redirect("/welcome?next=" + encodeURIComponent("/admin?scope=" + selected.scope + "&org=" + validAssignments[0].org_id));
  }
  redirect("/admin/select?scope=" + selected.scope);
}

export async function signUp(formData: FormData) {
  const email = safeText(formData.get("email"), 254).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const displayName = safeText(formData.get("display_name"), 120);
  const phone = safeText(formData.get("phone"), 32);
  const memberCategory = safeText(formData.get("member_category"), 20);
  const institutionId = safeText(formData.get("institution_id"), 64);
  const course = safeText(formData.get("course_of_study"), 120);
  const level = safeText(formData.get("level_of_study"), 80);
  const residence = safeText(formData.get("residential_state"), 80);
  let state = safeText(formData.get("state"), 80);
  let institutionName = "";
  let institutionCategory = "";
  let institutionOwnership = "";
  let institutionCity = "";
  let institutionRequestReason = "";
  let institutionRequest = false;

  const states = new Set(["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"]);
  if (!email || !displayName || password.length < 10 || !phone ||
      !["student", "non_student"].includes(memberCategory)) {
    redirect("/login?mode=signup&error=Complete%20the%20required%20fields%20and%20use%20a%20password%20of%20at%20least%2010%20characters");
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) redirect("/login?mode=signup&error=Registration%20is%20temporarily%20unavailable.%20Please%20contact%20support.");
  const supabase = await createClient();

  if (memberCategory === "student" && institutionId === "not_listed") {
    institutionName = safeText(formData.get("institution_name"), 240);
    institutionCategory = safeText(formData.get("institution_category"), 120);
    institutionOwnership = safeText(formData.get("institution_ownership"), 120);
    institutionCity = safeText(formData.get("institution_city"), 120);
    institutionRequestReason = safeText(formData.get("institution_request_reason"), 1000);
    institutionRequest = true;
    if (institutionName.length < 2 || !states.has(state) || !institutionCategory || !institutionOwnership) {
      redirect("/login?mode=signup&error=Enter%20the%20institution%20name,%20state,%20category%20and%20ownership%20to%20submit%20a%20verification%20request");
    }
  } else if (memberCategory === "student") {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuid.test(institutionId)) {
      redirect("/login?mode=signup&error=Choose%20an%20institution%20from%20the%20approved%20directory");
    }
    const { data: institution, error: institutionError } = await supabase
      .from("tertiary_institutions")
      .select("id,official_name,state_name")
      .eq("id", institutionId)
      .eq("verification_status", "approved")
      .maybeSingle();
    if (institutionError || !institution || !states.has(institution.state_name)) {
      redirect("/login?mode=signup&error=That%20institution%20is%20not%20available%20in%20the%20approved%20directory");
    }
    institutionName = institution.official_name;
    state = institution.state_name;
  } else if (!states.has(residence) || !states.has(state)) {
    redirect("/login?mode=signup&error=Select%20your%20residential%20state%20and%20preferred%20NAAS%20region");
  }

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: displayName,
        full_name: displayName,
        phone,
        member_category: memberCategory,
        institution_id: memberCategory === "student" && !institutionRequest ? institutionId : null,
        institution_name: memberCategory === "student" ? institutionName : null,
        state_of_admission: memberCategory === "student" ? state : null,
        institution_request: institutionRequest,
        institution_category: institutionRequest ? institutionCategory : null,
        institution_ownership: institutionRequest ? institutionOwnership : null,
        institution_city: institutionRequest ? institutionCity : null,
        institution_request_reason: institutionRequest ? institutionRequestReason : null,
        course_of_study: memberCategory === "student" ? course : null,
        level_of_study: memberCategory === "student" ? level : null,
        residential_state: memberCategory === "non_student" ? residence : null,
        preferred_region_state: memberCategory === "non_student" ? state : null,
        onboarding_version: "naasconnect-v3",
      },
      emailRedirectTo: new URL("/auth/callback", siteUrl).toString(),
    },
  });
  if (error) redirect("/login?mode=signup&error=Registration%20could%20not%20be%20completed.%20Please%20review%20your%20details%20or%20contact%20support.");
  redirect("/login?message=Account%20created.%20Check%20your%20email%20and%20confirm%20your%20address%20before%20signing%20in.");
}

export async function requestPasswordReset(formData: FormData) {
  const email = safeText(formData.get("email"), 254).toLowerCase();
  if (!email) redirect("/login?mode=reset&error=Enter%20your%20email");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) redirect("/login?mode=reset&error=Password%20recovery%20is%20temporarily%20unavailable");
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: new URL("/auth/callback?next=/reset-password", siteUrl).toString(),
  });
  if (error) redirect("/login?mode=reset&error=We%20could%20not%20send%20the%20reset%20email.%20Please%20try%20again.");
  redirect("/login?message=If%20an%20account%20exists,%20a%20password%20reset%20email%20has%20been%20sent");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function resendConfirmation(formData: FormData) {
  const email = safeText(formData.get("email"), 254).toLowerCase();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!email || !siteUrl) redirect("/login?error=Enter%20your%20email%20address");
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: new URL("/auth/callback", siteUrl).toString() },
  });
  if (error) redirect("/login?error=We%20could%20not%20resend%20the%20confirmation.%20Check%20the%20address%20or%20try%20again%20later.");
  redirect("/login?message=If%20the%20account%20is%20awaiting%20verification,%20a%20new%20confirmation%20email%20has%20been%20sent.");
}
