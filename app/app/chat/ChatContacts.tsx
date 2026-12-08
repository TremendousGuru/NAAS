"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { startDirectChat } from "./actions";

type Contact = { user_id: string; display_name: string; avatar_url: string | null };

export function ChatContacts() {
  const [query, setQuery] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function search() {
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc("get_chat_contacts", {
      p_search: query.trim() || null,
    });
    if (rpcError) {
      setError("Eligible member contacts could not be loaded.");
      setContacts([]);
    } else {
      setContacts((data ?? []) as Contact[]);
    }
    setLoading(false);
  }

  return <section className="portal-content-card">
    <h2>Start a private chat</h2>
    <p>Find an approved member by name. Their email and private profile details are not shown.</p>
    <form onSubmit={event => { event.preventDefault(); void search(); }}>
      <label>Member name<input value={query} onChange={event => setQuery(event.target.value)} maxLength={100}/></label>
      <button type="submit" disabled={loading}>{loading ? "Searching…" : "Search members"}</button>
    </form>
    {error && <p className="portal-inline-alert" role="alert">{error}</p>}
    {contacts.map(contact => <article key={contact.user_id} className="chat-contact">
      {contact.avatar_url && <img src={contact.avatar_url} alt="" width={40} height={40}/>}
      <b>{contact.display_name}</b>
      <form action={startDirectChat}><input type="hidden" name="other_user_id" value={contact.user_id}/><button type="submit">Message</button></form>
    </article>)}
    {!loading && contacts.length === 0 && !error && <small>Search to find eligible members.</small>}
  </section>;
}
