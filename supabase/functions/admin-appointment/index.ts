import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const appOrigin = Deno.env.get("APP_ORIGIN") ?? "null";
const cors = {
  "Access-Control-Allow-Origin": appOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TARGET_TYPES: Record<string, { targetType: string; approvalType: string; approvalRole: string }> = {
  union_admin: { targetType: "union", approvalType: "national", approvalRole: "national_admin" },
  zone_admin: { targetType: "zone", approvalType: "union", approvalRole: "union_admin" },
  campus_admin: { targetType: "campus", approvalType: "zone", approvalRole: "zone_admin" },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !secret) {
    return json({ error: "Server configuration incomplete" }, 500);
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization) return json({ error: "Authentication required" }, 401);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Invalid session" }, 401);

  const admin = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: { action?: string; request_id?: string };
  try {
    body = await req.json();
  } catch {
    console.warn("[admin-appointment] rejected request", { reason: "invalid_json" });
    return json({ error: "Invalid JSON", code: "INVALID_JSON" }, 400);
  }
  if (!body.request_id || !UUID.test(body.request_id)) {
    console.warn("[admin-appointment] rejected request", {
      reason: "invalid_request_id",
      action: body.action ?? null,
      requestIdPresent: typeof body.request_id === "string",
      requestIdLength: typeof body.request_id === "string" ? body.request_id.length : null,
    });
    return json({ error: "A valid request_id is required", code: "INVALID_REQUEST_ID" }, 400);
  }

  if (body.action === "invite") {
    const { data: request, error: requestError } = await userClient
      .from("admin_appointment_requests")
      .select("id,seat_id,nominee_email,nominee_user_id,status,reviewed_by,reviewed_at")
      .eq("id", body.request_id)
      .maybeSingle();

    if (requestError || !request) {
      return json({ error: "Appointment not found or not visible to this administrator" }, 404);
    }
    if (request.status !== "approved" || !request.reviewed_by || !request.reviewed_at) {
      return json({ error: "Appointment has not been approved" }, 409);
    }

    const { data: seat, error: seatError } = await admin
      .from("org_admin_seats")
      .select("id,org_id,approval_org_id,admin_role,status")
      .eq("id", request.seat_id)
      .maybeSingle();

    if (seatError || !seat || seat.status !== "awaiting_appointee") {
      return json({ error: "Administrator seat is not ready" }, 409);
    }

    const hierarchy = TARGET_TYPES[seat.admin_role];
    if (!hierarchy) return json({ error: "This administrator seat cannot be invited through this workflow" }, 409);
    const { data: organizations, error: organizationError } = await admin
      .from("org_units")
      .select("id,org_type")
      .in("id", [seat.org_id, seat.approval_org_id]);
    const targetOrg = organizations?.find((org) => org.id === seat.org_id);
    const approvalOrg = organizations?.find((org) => org.id === seat.approval_org_id);
    if (
      organizationError ||
      targetOrg?.org_type !== hierarchy.targetType ||
      approvalOrg?.org_type !== hierarchy.approvalType
    ) {
      return json({ error: "The administrator seat does not match the approval hierarchy" }, 409);
    }

    // Re-check active authority rather than relying on historical request visibility.
    const { data: authority, error: authorityError } = await userClient
      .from("org_memberships")
      .select("id,role")
      .eq("org_id", seat.approval_org_id)
      .eq("user_id", user.id)
      .eq("status", "active")
      .eq("role", hierarchy.approvalRole)
      .maybeSingle();

    if (authorityError || !authority) {
      return json({ error: "Only the current designated authority may send this invitation" }, 403);
    }

    const configuredAppOrigin = Deno.env.get("APP_ORIGIN");
    if (!configuredAppOrigin) return json({ error: "APP_ORIGIN is not configured" }, 500);

    if (!request.nominee_user_id) {
      return json({ error: "The nominee is not linked to a verified member account." }, 409);
    }

    const { data: nomineeResult, error: nomineeError } = await admin.auth.admin.getUserById(
      request.nominee_user_id,
    );
    const nominee = nomineeResult?.user;
    if (
      nomineeError ||
      !nominee ||
      !nominee.email_confirmed_at ||
      (nominee.email ?? "").toLowerCase() !== request.nominee_email.toLowerCase()
    ) {
      return json({ error: "The approved nominee account could not be verified." }, 409);
    }

    const redirectTo = new URL(
      "/auth/callback?next=" +
        encodeURIComponent("/admin/invitation?request_id=" + request.id),
      configuredAppOrigin,
    ).toString();

    const emailClient = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: linkError } = await emailClient.auth.signInWithOtp({
      email: request.nominee_email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: redirectTo,
      },
    });
    if (linkError) {
      return json({ error: "Could not send the secure sign-in link to the existing member." }, 502);
    }

    const now = new Date().toISOString();
    const { error: requestUpdateError } = await admin
      .from("admin_appointment_requests")
      .update({
        status: "invited",
        invited_user_id: nominee.id,
        invited_at: now,
      })
      .eq("id", request.id)
      .eq("status", "approved");

    if (requestUpdateError) {
      return json({
        error: "The sign-in link may have been sent, but the appointment record needs administrator reconciliation",
      }, 500);
    }

    return json({ ok: true, status: "invited" });
  }

  if (body.action === "accept") {
    const { data: request, error: requestError } = await admin
      .from("admin_appointment_requests")
      .select("id,seat_id,nominee_email,nominee_user_id,invited_user_id,status,reviewed_by,reviewed_at")
      .eq("id", body.request_id)
      .maybeSingle();

    if (requestError || !request) return json({ error: "Appointment not found" }, 404);
    if (
      !["approved", "invited", "accepted"].includes(request.status) ||
      request.nominee_user_id !== user.id ||
      (request.invited_user_id && request.invited_user_id !== user.id) ||
      !user.email_confirmed_at ||
      (user.email ?? "").toLowerCase() !== request.nominee_email.toLowerCase()
    ) {
      return json({ error: "Invitation does not belong to this account" }, 403);
    }
    if (!request.reviewed_by || !request.reviewed_at) {
      return json({ error: "The approved appointment record is incomplete" }, 409);
    }

    const { data: seat, error: seatError } = await admin
      .from("org_admin_seats")
      .select("id,org_id,admin_role,status")
      .eq("id", request.seat_id)
      .maybeSingle();

    if (seatError || !seat || !["awaiting_appointee", "active"].includes(seat.status)) {
      return json({ error: "Administrator seat is not available for acceptance" }, 409);
    }

    const now = new Date().toISOString();
    // Upsert makes acceptance retry-safe if an earlier attempt stopped during activation.
    const { error: membershipError } = await admin
      .from("org_memberships")
      .upsert({
        org_id: seat.org_id,
        user_id: user.id,
        role: seat.admin_role,
        status: "active",
        approved_by: request.reviewed_by,
        approved_at: request.reviewed_at,
        joined_at: now,
      }, { onConflict: "org_id,user_id" });

    if (membershipError) return json({ error: "Could not activate the administrator membership" }, 500);

    const { error: seatUpdateError } = await admin
      .from("org_admin_seats")
      .update({ status: "active" })
      .eq("id", seat.id)
      .in("status", ["awaiting_appointee", "active"]);

    if (seatUpdateError) return json({ error: "Membership active; administrator seat reconciliation required" }, 500);

    if (request.status !== "accepted") {
      const { error: requestUpdateError } = await admin
        .from("admin_appointment_requests")
        .update({
          status: "accepted",
          invited_user_id: user.id,
          accepted_at: now,
        })
        .eq("id", request.id)
        .in("status", ["approved", "invited"]);

      if (requestUpdateError) {
        return json({ error: "Membership active; appointment status reconciliation required" }, 500);
      }
    }

    return json({ ok: true, status: "active", org_id: seat.org_id, admin_role: seat.admin_role });
  }

  console.warn("[admin-appointment] rejected request", {
    reason: "unsupported_action",
    action: body.action ?? null,
  });
  return json({ error: "action must be invite or accept", code: "UNSUPPORTED_ACTION" }, 400);
});
