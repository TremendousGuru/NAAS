import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PortalSideNav from "../PortalSideNav";
import { ChatComposer } from "./ChatComposer";
import { ChatContacts } from "./ChatContacts";
import { ChatRealtime } from "./ChatRealtime";
import { blockChatMember, joinChatRoom, reportChatMessage, unblockChatMember } from "./actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Room = { id: string; name: string; scope_type: string; org_id: string | null };
type Direct = { id: string; user_low: string; user_high: string };
type ChatMessage = {
  id: string;
  room_id: string | null;
  direct_conversation_id: string | null;
  sender_user_id: string;
  content: string | null;
  attachment_path: string | null;
  attachment_kind: string | null;
  created_at: string;
};

const errorText: Record<string, string> = {
  join: "You cannot join that room. It may not match your approved membership.",
  direct: "A private chat could not be opened. Check your eligibility and member blocks.",
  send: "The message could not be sent. Check your eligibility and try again.",
  attachment: "That attachment is not available to your account.",
  report: "The report could not be submitted.",
  block: "The member could not be blocked.",
  message: "Add a message or valid attachment, then try again.",
};

function schemaNotInstalled(error: { code?: string } | null) {
  return !!error && ["42P01", "42883", "PGRST202", "PGRST205"].includes(error.code ?? "");
}

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; direct?: string; error?: string; reported?: string; blocked?: string; unblocked?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const [roomsResult, directResult, publicProfileResult, eligibilityResult, blocksResult] = await Promise.all([
    supabase.from("chat_rooms").select("id,name,scope_type,org_id").order("scope_type").order("name"),
    supabase.from("chat_direct_conversations").select("id,user_low,user_high").order("created_at", { ascending: false }).limit(50),
    supabase.from("profiles").select("display_name,avatar_url,profile_completed").eq("id", user.id).maybeSingle(),
    supabase.rpc("can_use_approved_member_chat"),
    supabase.from("chat_user_blocks").select("blocked_user_id").eq("blocker_user_id", user.id),
  ]);
  const loadError = roomsResult.error ?? directResult.error ?? publicProfileResult.error ??
    eligibilityResult.error ?? blocksResult.error;
  if (loadError) {
    const setupMissing = [roomsResult.error,directResult.error,eligibilityResult.error,blocksResult.error]
      .some(schemaNotInstalled);
    return <main className="member-app portal-app-frame chat-page"><PortalSideNav/><div className="portal-main-column">
      <header className="portal-main-topbar"><span>NAASCONNECT NIGERIA <i>/</i> MEMBER CHAT</span></header>
      <div className="portal-dashboard"><header className="portal-page-head"><span>MEMBER COMMUNITY</span><h1>Chat</h1></header>
        <section className="portal-content-card"><p className="portal-inline-alert" role="alert">
          {setupMissing
            ? "Chat is not enabled for this database yet. Its database setup has not been installed. Please contact the project administrator."
            : "Chat could not be loaded because the service returned an error. Refresh the page or contact support if it continues."}
        </p></section>
      </div>
    </div></main>;
  }
  const rooms = (roomsResult.data ?? []) as Room[];
  const conversations = (directResult.data ?? []) as Direct[];
  const profile = publicProfileResult.data;
  const hasEligibility = eligibilityResult.data === true && !eligibilityResult.error;
  const roomId = params.room && rooms.some(room => room.id === params.room) ? params.room :
    rooms.find(room => room.scope_type === "national")?.id;
  const directId = params.direct && conversations.some(item => item.id === params.direct) ? params.direct : undefined;
  const activeRoom = rooms.find(room => room.id === roomId);
  const activeDirect = conversations.find(item => item.id === directId);
  const activeDestination = !!activeDirect || !!activeRoom;

  const memberCheck = activeRoom
    ? await supabase.from("chat_room_members").select("room_id").eq("room_id", activeRoom.id).eq("user_id", user.id).maybeSingle()
    : null;
  const joined = !!memberCheck?.data;
  const messagesResult = hasEligibility && activeDestination && (!activeRoom || activeRoom.scope_type === "national" || joined)
    ? await supabase.from("chat_messages")
      .select("id,room_id,direct_conversation_id,sender_user_id,content,attachment_path,attachment_kind,created_at")
      .eq(activeRoom ? "room_id" : "direct_conversation_id", activeRoom?.id ?? activeDirect?.id)
      .order("created_at", { ascending: false })
      .limit(100)
    : { data: [], error: null };
  const messages = ((messagesResult.data ?? []) as ChatMessage[]).reverse();
  const blockedIds = (blocksResult.data ?? []).map(item => item.blocked_user_id);
  const otherIds = new Set([
    ...conversations.map(item => item.user_low === user.id ? item.user_high : item.user_low),
    ...blockedIds,
    ...messages.map(item => item.sender_user_id),
  ].filter(id => id !== user.id));
  const [memberProfilesResult, orgNamesResult] = await Promise.all([
    otherIds.size ? supabase.from("member_public_profiles").select("id,display_name,avatar_url").in("id", [...otherIds]) : Promise.resolve({ data: [], error: null }),
    rooms.some(room => room.org_id) ? supabase.from("org_units").select("id,name").in("id", rooms.map(room => room.org_id).filter((id): id is string => !!id)) : Promise.resolve({ data: [], error: null }),
  ]);
  const memberProfiles = new Map((memberProfilesResult.data ?? []).map(item => [item.id, item]));
  const orgNames = new Map((orgNamesResult.data ?? []).map(item => [item.id, item.name]));
  const signedUrls = new Map<string, string>();
  for (const message of messages) {
    if (!message.attachment_path) continue;
    const { data } = await supabase.storage.from("chat-media").createSignedUrl(message.attachment_path, 60 * 15);
    if (data?.signedUrl) signedUrls.set(message.id, data.signedUrl);
  }
  const otherUserId = activeDirect ? (activeDirect.user_low === user.id ? activeDirect.user_high : activeDirect.user_low) : "";

  return <main className="member-app portal-app-frame chat-page">
    <PortalSideNav/>
    <div className="portal-main-column">
      <header className="portal-main-topbar"><span>NAASCONNECT NIGERIA <i>/</i> MEMBER CHAT</span><span>{user.email}</span></header>
      <div className="portal-dashboard">
      <header className="portal-page-head"><span>MEMBER COMMUNITY</span><h1>Chat</h1><p>Connect with approved ASF members in private and community conversations.</p></header>
      {params.error && <p className="portal-inline-alert" role="alert">{errorText[params.error] ?? "The chat request could not be completed."}</p>}
      {params.reported && <p className="portal-inline-success" role="status">Thanks. Your report has been sent to the National moderation queue.</p>}
      {params.blocked && <p className="portal-inline-success" role="status">This member has been blocked. Private chat access is disabled.</p>}
      {params.unblocked && <p className="portal-inline-success" role="status">The member has been unblocked.</p>}
      {!profile?.profile_completed || !hasEligibility ? <section className="portal-content-card">
        <h2>Chat is for approved members</h2>
        <p>Verify your email, complete your member profile, and have an active membership in an approved ASF/chapter organization to use chat.</p>
        <Link href="/app/settings">Review your member profile</Link>
      </section> : <>
        <div className="chat-layout">
          <aside className="portal-content-card chat-list">
            <h2>Community rooms</h2>
            {rooms.map(room => {
              const isSelected = room.id === activeRoom?.id;
              return <Link key={room.id} href={"/app/chat?room=" + room.id} aria-current={isSelected ? "page" : undefined}>
                <b>{room.scope_type === "national" ? "Nationwide" : orgNames.get(room.org_id ?? "") ?? room.name}</b>
                <small>{room.scope_type === "national" ? "Open to all approved members" : "Official organization room"}</small>
              </Link>;
            })}
            <h2>Private conversations</h2>
            {conversations.map(conversation => {
              const contactId = conversation.user_low === user.id ? conversation.user_high : conversation.user_low;
              const contact = memberProfiles.get(contactId);
              return <Link key={conversation.id} href={"/app/chat?direct=" + conversation.id} aria-current={conversation.id === activeDirect?.id ? "page" : undefined}>
                <b>{contact?.display_name ?? "Approved member"}</b><small>Private conversation</small>
              </Link>;
            })}
            {blockedIds.length > 0 && <>
              <h2>Blocked members</h2>
              {blockedIds.map(blockedId => <div key={blockedId} className="chat-contact">
                <b>{memberProfiles.get(blockedId)?.display_name ?? "Member"}</b>
                <form action={unblockChatMember}><input type="hidden" name="other_user_id" value={blockedId}/><button type="submit">Unblock</button></form>
              </div>)}
            </>}
          </aside>
          <section className="portal-content-card chat-conversation">
            {activeDestination && (!activeRoom || activeRoom.scope_type === "national" || joined) &&
              <ChatRealtime roomId={activeRoom?.id} directId={activeDirect?.id}/>}
            <header><h2>{activeDirect
              ? memberProfiles.get(otherUserId)?.display_name ?? "Private conversation"
              : activeRoom?.scope_type === "national" ? "NAASCONNECT Community"
              : activeRoom ? orgNames.get(activeRoom.org_id ?? "") ?? activeRoom.name
              : "Select a conversation"}</h2>
              {activeDirect && <form action={blockChatMember}><input type="hidden" name="other_user_id" value={otherUserId}/><button type="submit">Block member</button></form>}
            </header>
            {messagesResult.error && <p className="portal-inline-alert" role="alert">Messages could not be loaded.</p>}
            {activeRoom && activeRoom.scope_type !== "national" && !joined ? <div className="chat-join-prompt">
              <p>Join this official organization room to read and send messages.</p>
              <form action={joinChatRoom}><input type="hidden" name="room_id" value={activeRoom.id}/><button type="submit">Join room</button></form>
            </div> : <div className="chat-message-list">
              {messages.map(message => {
                const author = message.sender_user_id === user.id ? profile?.display_name ?? "You" : memberProfiles.get(message.sender_user_id)?.display_name ?? "Approved member";
                const mediaUrl = signedUrls.get(message.id);
                return <article key={message.id} className={message.sender_user_id === user.id ? "chat-message chat-message-own" : "chat-message"}>
                  <header>{author}<time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</time></header>
                  {message.content && <p>{message.content}</p>}
                  {mediaUrl && message.attachment_kind === "image" && <a href={mediaUrl} target="_blank" rel="noreferrer"><img src={mediaUrl} alt="Shared image"/></a>}
                  {mediaUrl && message.attachment_kind === "video" && <video src={mediaUrl} controls preload="metadata"/>}
                  {mediaUrl && message.attachment_kind === "audio" && <audio src={mediaUrl} controls preload="metadata"/>}
                  {message.sender_user_id !== user.id && <details><summary>Report</summary><form action={reportChatMessage}>
                    <input type="hidden" name="message_id" value={message.id}/>
                    <label>Reason<select name="reason" required><option value="spam">Spam</option><option value="harassment">Harassment</option><option value="hate_or_abuse">Hate or abuse</option><option value="inappropriate">Inappropriate content</option><option value="other">Other</option></select></label>
                    <label>Details (optional)<textarea name="details" maxLength={1000}/></label>
                    <button type="submit">Send report</button>
                  </form></details>}
                </article>;
              })}
              {messages.length === 0 && <p className="portal-empty-inline">No messages here yet. Start the conversation.</p>}
            </div>}
            {activeRoom && (activeRoom.scope_type === "national" || joined) && <ChatComposer userId={user.id} roomId={activeRoom.id}/>}
            {activeDirect && <ChatComposer userId={user.id} directId={activeDirect.id}/>}
          </section>
        </div>
        <ChatContacts/>
      </>}
      </div>
    </div>
  </main>;
}
