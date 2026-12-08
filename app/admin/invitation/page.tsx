import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { acceptAdminInvitation } from "../actions";
export const dynamic="force-dynamic";
export const revalidate=0;
export default async function AdminInvitationPage({searchParams}:{searchParams:Promise<{request_id?:string;result?:string}>}) {
 const {request_id:requestId,result}=await searchParams;
 if(!requestId||!/^[0-9a-f-]{36}$/i.test(requestId)) redirect("/login?error=The%20administrator%20invitation%20link%20is%20invalid");
 const supabase=await createClient();const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user) redirect("/login?error=Sign%20in%20with%20the%20email%20address%20that%20received%20the%20administrator%20invitation");
 const {data:request}=await supabase.from("admin_appointment_requests").select("id,nominee_name,nominee_email,status,invited_user_id,nominee_user_id").eq("id",requestId).maybeSingle();
 const matching=!!request&&request.nominee_user_id===user.id&&user.email_confirmed_at!=null&&(user.email??"").toLowerCase()===request.nominee_email.toLowerCase();
 if(matching&&request.status==="accepted") redirect("/admin");
 const canAccept=matching&&["approved","invited"].includes(request.status);
 const resultMessage:Record<string,string>={
  failed:"We could not confirm your administrator access. Your member account and password are unchanged. Please try again or contact support with the reference code below.",
  INVALID_JSON:"The acceptance request could not be read. Refresh this page and try again.",
  INVALID_REQUEST_ID:"This appointment link is incomplete. Return to Notifications and open the nomination again.",
  UNSUPPORTED_ACTION:"This acceptance link is out of date. Refresh the page and try again.",
 };
 const failureMessage=resultMessage[result ?? ""]??null;
 return <main className="portals-page"><header><Link href="/" className="portals-brand">NAASCONNECT NIGERIA</Link><Link href="/login">Switch account</Link></header><section className="portals-heading"><span className="public-eyebrow">SECURE ADMINISTRATOR ONBOARDING</span><h1>{matching?"Review your appointment.":"Appointment verification"}</h1><p>{matching&&canAccept?"Your nomination has been approved. Accept it here while signed in to NAASCONNECT. No email invitation is required, and your existing member account and password stay the same.":failureMessage??"This appointment is not available to the signed-in account."}</p></section>{matching&&request?<div className="portals-grid"><article><span className="portal-number">{canAccept?"APPROVED APPOINTMENT":"APPOINTMENT STATUS"}</span><h2>{request.nominee_name}</h2><p>{request.nominee_email}</p><small>{canAccept?"Accepting activates only the administrator role approved for this appointment. Your personal sign-in details are unchanged.":`This appointment is ${request.status.replaceAll("_"," ")}. No administrator access is active unless the appointment is approved and accepted.`}</small>{failureMessage&&<p className="portal-inline-alert" role="alert">{failureMessage}{result!=="failed"&&<> <span>Reference: {result}</span></>}</p>}{canAccept?<form action={acceptAdminInvitation}><input type="hidden" name="request_id" value={requestId}/><button type="submit">Accept appointment and open workspace</button></form>:<Link href="/app/notifications">Return to notifications</Link>}</article></div>:<footer>For security, sign in with the confirmed member account that was nominated. Do not forward an appointment link.</footer>}</main>;
}
