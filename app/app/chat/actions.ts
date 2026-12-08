"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function joinChatRoom(formData: FormData) {
  const roomId = String(formData.get("room_id") ?? "");
  if (!UUID.test(roomId)) redirect("/app/chat?error=room");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("join_chat_room", { p_room_id: roomId });
  if (error) redirect("/app/chat?room=" + roomId + "&error=join");
  revalidatePath("/app/chat");
  redirect("/app/chat?room=" + roomId);
}

export async function startDirectChat(formData: FormData) {
  const otherUserId = String(formData.get("other_user_id") ?? "");
  if (!UUID.test(otherUserId)) redirect("/app/chat?error=member");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: conversationId, error } = await supabase.rpc("start_direct_chat", {
    p_other_user_id: otherUserId,
  });
  if (error || typeof conversationId !== "string" || !UUID.test(conversationId)) {
    redirect("/app/chat?error=direct");
  }
  redirect("/app/chat?direct=" + conversationId);
}

export async function sendChatMessage(formData: FormData) {
  const roomId = String(formData.get("room_id") ?? "");
  const directId = String(formData.get("direct_id") ?? "");
  const content = String(formData.get("content") ?? "").trim();
  const attachmentPath = String(formData.get("attachment_path") ?? "").trim();
  const attachmentKind = String(formData.get("attachment_kind") ?? "").trim();
  if ((roomId && !UUID.test(roomId)) || (directId && !UUID.test(directId)) ||
      Boolean(roomId) === Boolean(directId) || (!content && !attachmentPath) ||
      content.length > 4000 ||
      (attachmentPath && !["image","video","audio"].includes(attachmentKind))) {
    redirect("/app/chat?error=message");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  if (attachmentPath && !attachmentPath.startsWith(user.id + "/")) {
    redirect("/app/chat?error=attachment");
  }
  const { error } = await supabase.from("chat_messages").insert({
    room_id: roomId || null,
    direct_conversation_id: directId || null,
    sender_user_id: user.id,
    content: content || null,
    attachment_path: attachmentPath || null,
    attachment_kind: attachmentPath ? attachmentKind : null,
  });
  if (error) {
    if (attachmentPath) await supabase.storage.from("chat-media").remove([attachmentPath]);
    console.error("[NAASCONNECT] chat message send failed", {
      actorId: user.id, roomId: roomId || null, directId: directId || null,
      code: error.code, message: error.message,
    });
    redirect("/app/chat?error=send");
  }
  revalidatePath("/app/chat");
  redirect(roomId ? "/app/chat?room=" + roomId : "/app/chat?direct=" + directId);
}

export async function reportChatMessage(formData: FormData) {
  const messageId = String(formData.get("message_id") ?? "");
  const reason = String(formData.get("reason") ?? "");
  const details = String(formData.get("details") ?? "").trim();
  if (!UUID.test(messageId) || !["spam","harassment","hate_or_abuse","inappropriate","other"].includes(reason)) {
    redirect("/app/chat?error=report");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.from("chat_message_reports").insert({
    message_id: messageId, reporter_user_id: user.id, reason, details: details || null,
  });
  if (error) redirect("/app/chat?error=report");
  revalidatePath("/admin/moderation");
  redirect("/app/chat?reported=1");
}

export async function blockChatMember(formData: FormData) {
  const otherUserId = String(formData.get("other_user_id") ?? "");
  if (!UUID.test(otherUserId)) redirect("/app/chat?error=member");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("block_chat_member", { p_user_id: otherUserId });
  if (error) redirect("/app/chat?error=block");
  revalidatePath("/app/chat");
  redirect("/app/chat?blocked=1");
}

export async function unblockChatMember(formData: FormData) {
  const otherUserId = String(formData.get("other_user_id") ?? "");
  if (!UUID.test(otherUserId)) redirect("/app/chat?error=member");
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.from("chat_user_blocks")
    .delete().eq("blocker_user_id", user.id).eq("blocked_user_id", otherUserId);
  if (error) redirect("/app/chat?error=block");
  revalidatePath("/app/chat");
  redirect("/app/chat?unblocked=1");
}

export async function reviewChatMessageReport(formData: FormData) {
  const reportId = String(formData.get("report_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!UUID.test(reportId) || !["reviewed","dismissed"].includes(decision) || note.length > 1000) {
    redirect("/admin/moderation?error=invalid");
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { error } = await supabase.rpc("review_chat_message_report", {
    p_report_id: reportId, p_decision: decision, p_note: note || null,
  });
  if (error) {
    console.error("[NAASCONNECT] chat report review failed", {
      actorId: user.id, reportId, code: error.code, message: error.message,
    });
    redirect("/admin/moderation?error=review");
  }
  revalidatePath("/admin/moderation");
  revalidatePath("/app/chat");
  redirect("/admin/moderation?result=reviewed");
}
