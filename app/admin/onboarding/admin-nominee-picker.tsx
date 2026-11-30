"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { submitAdminAppointment } from "../actions";

type Candidate = { user_id: string; display_name: string; email: string; institution_name: string | null };

export function AdminNomineePicker({ seatId }: { seatId: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");

  async function loadCandidates() {
    if (loading || candidates.length) return;
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc("get_admin_appointment_candidates", { p_seat_id: seatId });
    if (rpcError) setError("Eligible members could not be loaded. Confirm the seat and your approval authority.");
    else setCandidates((data ?? []) as Candidate[]);
    setLoading(false);
  }

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return candidates.filter((candidate) =>
      !term || [candidate.display_name, candidate.email, candidate.institution_name ?? ""].some(value => value.toLowerCase().includes(term))
    );
  }, [candidates, query]);

  return <div className="admin-nomination-form">
    <button type="button" onClick={() => { const next = !open; setOpen(next); if (next) void loadCandidates(); }}>
      {open ? "Close member selector" : "Select an existing NAAS member"}
    </button>
    {open && <div className="admin-candidate-picker">
      <label>Search eligible members
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by name, email or institution" />
      </label>
      {loading && <p role="status">Loading eligible members…</p>}
      {error && <p className="portal-inline-alert" role="alert">{error}</p>}
      {!loading && !error && candidates.length === 0 && <p className="portal-empty-inline">No eligible completed member profiles were found for this seat.</p>}
      {candidates.length > 0 && <>
        <label>Eligible member
          <select value={selected} onChange={event => setSelected(event.target.value)} required>
            <option value="">Choose a member</option>
            {filtered.map(candidate => <option key={candidate.user_id} value={candidate.user_id}>
              {candidate.display_name} — {candidate.email}{candidate.institution_name ? " · " + candidate.institution_name : ""}
            </option>)}
          </select>
        </label>
        <form action={submitAdminAppointment}>
          <input type="hidden" name="seat_id" value={seatId} />
          <input type="hidden" name="nominee_user_id" value={selected} />
          <button type="submit" disabled={!selected}>Submit selected member for approval</button>
        </form>
        {filtered.length === 0 && <p className="portal-empty-inline">No members match this search.</p>}
      </>}
    </div>}
  </div>;
}
