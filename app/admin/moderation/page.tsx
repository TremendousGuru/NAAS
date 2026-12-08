import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { reviewChatMessageReport } from "@/app/app/chat/actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Report = {
  report_id: string;
  message_id: string;
  reason: string;
  details: string | null;
  reported_at: string;
  message_content: string | null;
  attachment_path: string | null;
  attachment_kind: string | null;
  sender_user_id: string;
};

export default async function ChatModerationPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; result?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: assignments, error: assignmentError } = await supabase.from("org_memberships")
    .select("id,org_units!inner(org_type,status)").eq("user_id", user.id)
    .eq("role", "national_admin").eq("status", "active")
    .eq("org_units.org_type", "national").eq("org_units.status", "active").limit(1);
  if (assignmentError || !assignments?.length) redirect("/app?access=restricted");
  const { data, error } = await supabase.rpc("get_chat_moderation_queue");
  const reports = (data ?? []) as Report[];
  const signedUrls = new Map<string, string>();
  for (const report of reports) {
    if (!report.attachment_path) continue;
    const { data: signed } = await supabase.storage.from("chat-media")
      .createSignedUrl(report.attachment_path, 15 * 60);
    if (signed?.signedUrl) signedUrls.set(report.report_id, signed.signedUrl);
  }
  return <main className="member-app admin-leadership-page">
    <header className="member-topbar"><Link href="/admin">← Administration workspace</Link><Link href="/app/chat">Community chat</Link></header>
    <div className="admin-leadership-main">
      <div className="admin-page-heading"><div><span className="section-kicker">COMMUNITY SAFETY</span><h1>Chat reports</h1>
        <p>Review member reports. Mark a report reviewed to hide its message, or dismiss it to leave the message visible.</p></div></div>
      {params.result && <p className="portal-inline-success" role="status">Report review saved.</p>}
      {params.error && <p className="portal-inline-alert" role="alert">The review could not be completed. Refresh and try again.</p>}
      {error ? <p className="portal-inline-alert" role="alert">The report queue could not be loaded.</p> :
        reports.length === 0 ? <p className="portal-empty-inline">There are no open chat reports.</p> :
        <div className="admin-executive-list">{reports.map(report => {
          const mediaUrl = signedUrls.get(report.report_id);
          return <article key={report.report_id} className="chat-moderation-report">
            <div>
              <b>{report.reason.replaceAll("_", " ")}</b>
              <small>Reported {new Date(report.reported_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</small>
              <small>Sender ID: {report.sender_user_id}</small>
              {report.message_content && <p>{report.message_content}</p>}
              {report.attachment_kind === "image" && mediaUrl && <img src={mediaUrl} alt="Reported image" width={240}/>}
              {report.attachment_kind === "video" && mediaUrl && <video src={mediaUrl} controls preload="metadata"/>}
              {report.attachment_kind === "audio" && mediaUrl && <audio src={mediaUrl} controls preload="metadata"/>}
              {report.details && <p><b>Report details:</b> {report.details}</p>}
              <form action={reviewChatMessageReport} className="chat-moderation-form">
                <input type="hidden" name="report_id" value={report.report_id}/>
                <label>Moderator note (optional)<textarea name="note" maxLength={1000}/></label>
                <button name="decision" value="reviewed" type="submit">Review and hide message</button>
                <button name="decision" value="dismissed" type="submit">Dismiss report</button>
              </form>
            </div>
          </article>;
        })}</div>}
    </div>
  </main>;
}
