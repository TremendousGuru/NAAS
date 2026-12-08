"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function ChatRealtime({ roomId, directId }: { roomId?: string; directId?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!roomId && !directId) return;
    const supabase = createClient();
    const filter = roomId ? `room_id=eq.${roomId}` : `direct_conversation_id=eq.${directId}`;
    const channel = supabase.channel(`chat-${roomId ?? directId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "chat_messages",
        filter,
      }, () => router.refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [directId, roomId, router]);
  return null;
}
