"use client";

import { useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { sendChatMessage } from "./actions";

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const allowedTypes = new Set([
  "image/jpeg","image/png","image/webp","video/mp4","video/webm",
  "audio/webm","audio/mp4","audio/mpeg","audio/ogg",
]);

export function ChatComposer({ userId, roomId, directId }: {
  userId: string; roomId?: string; directId?: string;
}) {
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);

  async function recordVoiceNote() {
    setError("");
    try {
      if (recording) {
        recorder.current?.stop();
        return;
      }
      const currentStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = currentStream;
      const instance = new MediaRecorder(currentStream);
      const chunks: BlobPart[] = [];
      instance.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      instance.onstop = () => {
        const type = (instance.mimeType || "audio/webm").split(";")[0];
        const file = new File(chunks, `voice-note.${type.includes("mp4") ? "m4a" : "webm"}`, { type });
        if (file.size > MAX_FILE_BYTES) setError("Voice notes must be 25 MB or smaller.");
        else setRecordedFile(file);
        currentStream.getTracks().forEach(track => track.stop());
        setRecording(false);
      };
      instance.start();
      recorder.current = instance;
      setRecording(true);
    } catch {
      setError("Microphone access was not available. Check browser permission or choose an audio file.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const input = form.elements.namedItem("media") as HTMLInputElement | null;
    const file = recordedFile ?? input?.files?.[0] ?? null;
    let path = "";
    let kind = "";
    if (file) {
      if (file.size > MAX_FILE_BYTES || !allowedTypes.has(file.type)) {
        setError("Choose an image, video or voice recording in a supported format, up to 25 MB.");
        return;
      }
      kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "audio";
      const extension = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").slice(0, 8) || "bin";
      path = `${userId}/${crypto.randomUUID()}.${extension}`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage.from("chat-media").upload(path, file, {
        contentType: file.type, upsert: false,
      });
      if (uploadError) {
        setError("The attachment could not be uploaded. Check your connection and try again.");
        return;
      }
    }
    data.set("attachment_path", path);
    data.set("attachment_kind", kind);
    setRecordedFile(null);
    await sendChatMessage(data);
  }

  return <form onSubmit={submit} className="chat-composer">
    <input type="hidden" name="room_id" value={roomId ?? ""}/>
    <input type="hidden" name="direct_id" value={directId ?? ""}/>
    <label className="sr-only" htmlFor="chat-message-content">Write a message</label>
    <textarea id="chat-message-content" name="content" maxLength={4000} rows={2} placeholder="Write a message…"/>
    <div className="chat-composer-actions">
      <label>Attach image, video or audio
        <input name="media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/webm,audio/mp4,audio/mpeg,audio/ogg"/>
      </label>
      <button type="button" onClick={() => void recordVoiceNote()}>{recording ? "Stop recording" : "Record voice note"}</button>
      {recordedFile && <span>Voice note ready · {(recordedFile.size / 1024 / 1024).toFixed(1)} MB</span>}
      <button type="submit" disabled={recording}>Send</button>
    </div>
    {error && <p className="portal-inline-alert" role="alert">{error}</p>}
  </form>;
}
