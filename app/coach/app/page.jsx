"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabase";
import ClientMessages from "../../../components/ClientMessages";
import { disablePush, enablePush, isIOS, pushStatus } from "../../../lib/pushClient";

/*
 * Get Cha Right Coach — phone-first app for in-gym coaching.
 * Clients: search, quick-add. Inbox: every conversation, unread first.
 * Client: log a session, weigh-ins and best lifts, chat, contact + invite.
 */

const PLACEHOLDER = "@clients.getcharightfitness.com";
const GOLD = "#F4C20D";
const today = () => new Date().toLocaleDateString("en-CA");
const fmtDate = (d) =>
  new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const blankSet = (prev) => ({ reps: prev?.reps ?? "", weight: prev?.weight ?? "" });
const blankExercise = () => ({ name: "", sets: [blankSet()] });

async function api(path, body) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${data?.session?.access_token || ""}` },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong.");
  return json;
}

export default function CoachApp() {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [clients, setClients] = useState([]);
  const [messages, setMessages] = useState([]);
  const [lastSessions, setLastSessions] = useState({});
  const [view, setView] = useState("clients");
  const [selectedId, setSelectedId] = useState(null);
  const [clientTab, setClientTab] = useState("log");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState("");
  const [push, setPush] = useState("off");

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { window.location.href = "/login?next=/coach/app"; return; }
    const me = session.user;
    setUser(me);

    const { data: profile } = await supabase.from("profiles").select("role, full_name").eq("id", me.id).single();
    if (!["coach", "admin"].includes(profile?.role)) { setFatal("This app is for coaches. Members can use the member area."); setLoading(false); return; }

    const { data: ws } = await supabase.from("coach_workspaces").select("id, name, brand_name").eq("owner_id", me.id).maybeSingle();
    if (!ws) { setFatal("Your coach workspace isn't set up yet. Open the full coach dashboard first."); setLoading(false); return; }
    setWorkspace(ws);

    const { data: members } = await supabase
      .from("workspace_members").select("user_id")
      .eq("workspace_id", ws.id).eq("workspace_role", "client").eq("status", "active");
    const ids = (members || []).map((m) => m.user_id);
    if (!ids.length) { setClients([]); setLoading(false); return; }

    const [{ data: profiles }, { data: msgs }, { data: sessions }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, phone, goal, added_by_coach, created_at").in("id", ids),
      supabase.from("client_messages").select("id, client_id, sender_id, body, created_at, read_at")
        .in("client_id", ids).order("created_at", { ascending: false }).limit(500),
      supabase.from("gym_sessions").select("client_id, session_date").in("client_id", ids)
        .order("session_date", { ascending: false }).limit(500),
    ]);
    const last = {};
    for (const s of sessions || []) if (!last[s.client_id]) last[s.client_id] = s.session_date;
    setLastSessions(last);
    setMessages(msgs || []);
    setClients((profiles || []).sort((a, b) => (a.full_name || "").localeCompare(b.full_name || "")));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    pushStatus().then(setPush).catch(() => setPush("unsupported"));
    const p = new URLSearchParams(window.location.search);
    if (p.get("client")) { setSelectedId(p.get("client")); setClientTab(p.get("tab") === "chat" ? "chat" : "log"); }
  }, [load]);

  const inbox = useMemo(() => {
    const byClient = {};
    for (const m of messages) {
      const c = (byClient[m.client_id] ||= { last: m, unread: 0 });
      if (!m.read_at && m.sender_id !== user?.id) c.unread++;
    }
    return clients
      .filter((c) => byClient[c.id])
      .map((c) => ({ client: c, ...byClient[c.id] }))
      .sort((a, b) => (b.unread > 0) - (a.unread > 0) || new Date(b.last.created_at) - new Date(a.last.created_at));
  }, [messages, clients, user]);

  const unreadTotal = inbox.reduce((n, x) => n + x.unread, 0);
  const selected = clients.find((c) => c.id === selectedId);
  const shown = clients.filter((c) =>
    `${c.full_name} ${c.phone || ""} ${c.email || ""}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  async function togglePush() {
    try {
      if (push === "on") setPush(await disablePush());
      else setPush(await enablePush(user.id));
    } catch (e) { alert(e.message || "Couldn't turn on notifications."); }
  }

  function openClient(id, tab = "log") {
    setSelectedId(id); setClientTab(tab);
    window.history.replaceState(null, "", `/coach/app?client=${id}`);
    window.scrollTo(0, 0);
  }
  function closeClient() {
    setSelectedId(null);
    window.history.replaceState(null, "", "/coach/app");
    load();
  }

  if (loading) return <main className="capp"><p className="muted pad">Loading…</p><Styles /></main>;
  if (fatal) return <main className="capp"><div className="card pad"><p>{fatal}</p><a className="btn-gold" style={{ background: GOLD }} href="/coach">Open coach dashboard</a></div><Styles /></main>;

  return (
    <main className="capp">
      <header className="top">
        {selected ? (
          <a className="back" href="#" onClick={(e) => { e.preventDefault(); closeClient(); }}>‹ Clients</a>
        ) : (
          <div><div className="brand">GET CHA RIGHT</div><div className="title">Coach</div></div>
        )}
        <NotifyChip status={push} onToggle={togglePush} />
      </header>

      {selected ? (
        <ClientView
          client={selected}
          coach={user}
          tab={clientTab}
          setTab={setClientTab}
          lastSession={lastSessions[selected.id]}
          onChanged={load}
        />
      ) : (
        <>
          <nav className="tabs" role="tablist">
            <div role="tab" aria-selected={view === "clients"} className={view === "clients" ? "tab on" : "tab"} onClick={() => setView("clients")}>Clients ({clients.length})</div>
            <div role="tab" aria-selected={view === "inbox"} className={view === "inbox" ? "tab on" : "tab"} onClick={() => setView("inbox")}>
              Inbox{unreadTotal > 0 && <span className="badge">{unreadTotal}</span>}
            </div>
          </nav>

          {view === "clients" && (
            <div className="pad">
              <div className="row">
                <input className="input grow" placeholder="Search clients" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search clients" />
                <a href="#" className="btn-gold" style={{ background: GOLD }} onClick={(e) => { e.preventDefault(); setAdding(true); }}>+ Add</a>
              </div>
              {adding && <QuickAdd onDone={(c) => { setAdding(false); if (c) { load().then(() => openClient(c.id)); } }} />}
              {!shown.length && <p className="muted">{clients.length ? "No clients match." : "No clients yet. Tap + Add to add your first gym client."}</p>}
              <ul className="list">
                {shown.map((c) => {
                  const unread = inbox.find((x) => x.client.id === c.id)?.unread || 0;
                  return (
                    <li key={c.id} className="item" onClick={() => openClient(c.id)}>
                      <div className="avatar">{(c.full_name || "?").slice(0, 1).toUpperCase()}</div>
                      <div className="grow">
                        <div className="name">{c.full_name || c.email}</div>
                        <div className="sub">{lastSessions[c.id] ? `Last session ${fmtDate(lastSessions[c.id])}` : "No sessions yet"}{c.goal ? ` · ${c.goal}` : ""}</div>
                      </div>
                      {unread > 0 && <span className="badge">{unread}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {view === "inbox" && (
            <div className="pad">
              {!inbox.length && <p className="muted">No messages yet.</p>}
              <ul className="list">
                {inbox.map(({ client, last, unread }) => (
                  <li key={client.id} className="item" onClick={() => openClient(client.id, "chat")}>
                    <div className="avatar">{(client.full_name || "?").slice(0, 1).toUpperCase()}</div>
                    <div className="grow">
                      <div className="name">{client.full_name}</div>
                      <div className={unread ? "sub strong" : "sub"}>{last.sender_id === user.id ? "You: " : ""}{last.body.slice(0, 70)}</div>
                    </div>
                    {unread > 0 ? <span className="badge">{unread}</span> : <span className="sub">{fmtDate(last.created_at)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="foot"><a href="/coach">Open full coach dashboard</a></p>
        </>
      )}
      <Styles />
    </main>
  );
}

function NotifyChip({ status, onToggle }) {
  if (status === "unsupported") return null;
  if (status === "needs-install") {
    return <span className="chip" title="Add to Home Screen first">🔔 {isIOS() ? "Add to Home Screen for alerts" : "Install for alerts"}</span>;
  }
  if (status === "blocked") return <span className="chip">🔕 Alerts blocked in settings</span>;
  return (
    <a href="#" className={status === "on" ? "chip on" : "chip"} onClick={(e) => { e.preventDefault(); onToggle(); }}>
      {status === "on" ? "🔔 Alerts on" : "🔔 Turn on alerts"}
    </a>
  );
}

function QuickAdd({ onDone }) {
  const [form, setForm] = useState({ fullName: "", phone: "", goal: "", email: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const { client } = await api("/api/coach/quick-add-client", form);
      onDone(client);
    } catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <form className="card" onSubmit={submit}>
      <div className="h">Add a client</div>
      <input className="input" placeholder="Full name *" value={form.fullName} onChange={set("fullName")} required autoFocus aria-label="Full name" />
      <input className="input" placeholder="Phone" type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} aria-label="Phone" />
      <input className="input" placeholder="Goal (e.g. lose 20 lb, bench 225)" value={form.goal} onChange={set("goal")} aria-label="Goal" />
      <input className="input" placeholder="Email (optional, to invite them to the app)" type="email" value={form.email} onChange={set("email")} aria-label="Email" />
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="submit" disabled={busy} style={{ background: GOLD }} className="grow">{busy ? "Adding…" : "Add client"}</button>
        <a href="#" className="link" onClick={(e) => { e.preventDefault(); onDone(null); }}>Cancel</a>
      </div>
    </form>
  );
}

function ClientView({ client, coach, tab, setTab, lastSession, onChanged }) {
  const tabs = [["log", "Log"], ["progress", "Progress"], ["chat", "Chat"], ["info", "Info"]];
  return (
    <div>
      <div className="pad hero">
        <div className="avatar big">{(client.full_name || "?").slice(0, 1).toUpperCase()}</div>
        <div>
          <div className="name big">{client.full_name}</div>
          <div className="sub">{client.goal || "No goal set"}{lastSession ? ` · last session ${fmtDate(lastSession)}` : ""}</div>
        </div>
      </div>
      <nav className="tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <div key={k} role="tab" aria-selected={tab === k} className={tab === k ? "tab on" : "tab"} onClick={() => setTab(k)}>{label}</div>
        ))}
      </nav>
      <div className="pad">
        {tab === "log" && <LogSession client={client} coach={coach} onSaved={onChanged} />}
        {tab === "progress" && <Progress client={client} />}
        {tab === "chat" && <ClientMessages clientId={client.id} currentUser={coach} conversationName={client.full_name} isCoach />}
        {tab === "info" && <Info client={client} onChanged={onChanged} />}
      </div>
    </div>
  );
}

function LogSession({ client, coach, onSaved }) {
  const [library, setLibrary] = useState([]);
  const [date, setDate] = useState(today());
  const [exercises, setExercises] = useState([blankExercise()]);
  const [notes, setNotes] = useState("");
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const loadHistory = useCallback(async () => {
    const { data } = await supabase
      .from("gym_sessions")
      .select("id, session_date, notes, gym_session_sets(exercise_name, exercise_order, set_number, reps, weight, weight_unit)")
      .eq("client_id", client.id)
      .order("session_date", { ascending: false })
      .order("id", { ascending: false })
      .limit(8);
    setHistory(data || []);
  }, [client.id]);

  useEffect(() => {
    supabase.from("exercises").select("id, name").eq("is_active", true).order("name").then(({ data }) => setLibrary(data || []));
    loadHistory();
  }, [loadHistory]);

  function updateSet(ei, si, key, value) {
    setExercises((xs) => xs.map((x, i) => i !== ei ? x : { ...x, sets: x.sets.map((s, j) => j === si ? { ...s, [key]: value } : s) }));
  }
  const addSet = (ei) => setExercises((xs) => xs.map((x, i) => i !== ei ? x : { ...x, sets: [...x.sets, blankSet(x.sets.at(-1))] }));
  const removeSet = (ei, si) => setExercises((xs) => xs.map((x, i) => i !== ei ? x : { ...x, sets: x.sets.filter((_, j) => j !== si) }));
  const setName = (ei, name) => setExercises((xs) => xs.map((x, i) => i === ei ? { ...x, name } : x));

  function repeatLast() {
    const last = history[0];
    if (!last) return;
    const grouped = [];
    for (const s of [...last.gym_session_sets].sort((a, b) => a.exercise_order - b.exercise_order || a.set_number - b.set_number)) {
      let ex = grouped.find((g) => g.name === s.exercise_name);
      if (!ex) grouped.push((ex = { name: s.exercise_name, sets: [] }));
      ex.sets.push({ reps: s.reps ?? "", weight: s.weight ?? "" });
    }
    setExercises(grouped.length ? grouped : [blankExercise()]);
    setMsg(`Copied ${fmtDate(last.session_date)}. Adjust and save.`);
  }

  async function save() {
    const filled = exercises
      .map((x) => ({ ...x, name: x.name.trim(), sets: x.sets.filter((s) => s.reps !== "" || s.weight !== "") }))
      .filter((x) => x.name && x.sets.length);
    if (!filled.length) { setMsg("Add at least one exercise with a set."); return; }
    setBusy(true); setMsg("");
    const { data: session, error } = await supabase
      .from("gym_sessions")
      .insert({ client_id: client.id, coach_id: coach.id, session_date: date, notes: notes.trim() || null })
      .select("id").single();
    if (error) { setMsg("Couldn't save the session. Please try again."); setBusy(false); return; }
    const rows = filled.flatMap((x, i) => {
      const match = library.find((l) => l.name.toLowerCase() === x.name.toLowerCase());
      return x.sets.map((s, j) => ({
        session_id: session.id,
        exercise_id: match?.id ?? null,
        exercise_name: match?.name ?? x.name,
        exercise_order: i + 1,
        set_number: j + 1,
        reps: s.reps === "" ? null : Math.max(0, parseInt(s.reps, 10) || 0),
        weight: s.weight === "" ? null : Math.max(0, Number(s.weight) || 0),
        weight_unit: "lb",
      }));
    });
    const { error: setError } = await supabase.from("gym_session_sets").insert(rows);
    if (setError) {
      await supabase.from("gym_sessions").delete().eq("id", session.id);
      setMsg("Couldn't save the sets. Please try again."); setBusy(false); return;
    }
    setExercises([blankExercise()]); setNotes(""); setDate(today());
    setMsg("Session saved ✓");
    setBusy(false);
    loadHistory(); onSaved?.();
  }

  return (
    <div>
      <div className="card">
        <div className="row between">
          <div className="h">Log a session</div>
          <input className="input date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Session date" />
        </div>
        {history.length > 0 && <a href="#" className="link small" onClick={(e) => { e.preventDefault(); repeatLast(); }}>↻ Repeat last session</a>}
        <datalist id="exercise-library">{library.map((l) => <option key={l.id} value={l.name} />)}</datalist>
        {exercises.map((x, ei) => (
          <div key={ei} className="exercise">
            <input className="input" list="exercise-library" placeholder={`Exercise ${ei + 1}`} value={x.name} onChange={(e) => setName(ei, e.target.value)} aria-label={`Exercise ${ei + 1}`} />
            <div className="sethead"><span>Set</span><span>Reps</span><span>Weight (lb)</span><span /></div>
            {x.sets.map((s, si) => (
              <div key={si} className="setrow">
                <span className="setno">{si + 1}</span>
                <input className="input" inputMode="numeric" value={s.reps} onChange={(e) => updateSet(ei, si, "reps", e.target.value.replace(/[^0-9]/g, ""))} aria-label={`Set ${si + 1} reps`} />
                <input className="input" inputMode="decimal" value={s.weight} onChange={(e) => updateSet(ei, si, "weight", e.target.value.replace(/[^0-9.]/g, ""))} aria-label={`Set ${si + 1} weight`} />
                <a href="#" className="x" aria-label="Remove set" onClick={(e) => { e.preventDefault(); removeSet(ei, si); }}>×</a>
              </div>
            ))}
            <a href="#" className="link small" onClick={(e) => { e.preventDefault(); addSet(ei); }}>+ Add set</a>
          </div>
        ))}
        <a href="#" className="link" onClick={(e) => { e.preventDefault(); setExercises((xs) => [...xs, blankExercise()]); }}>+ Add exercise</a>
        <textarea className="input" rows={2} placeholder="Session notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Session notes" />
        {msg && <p className={msg.includes("✓") || msg.startsWith("Copied") ? "ok" : "error"}>{msg}</p>}
        <button type="button" onClick={save} disabled={busy} style={{ background: GOLD }}>{busy ? "Saving…" : "Save session"}</button>
      </div>

      <div className="h mt">Recent sessions</div>
      {!history.length && <p className="muted">No sessions logged yet.</p>}
      {history.map((h) => {
        const byEx = {};
        for (const s of h.gym_session_sets) (byEx[s.exercise_name] ||= []).push(s);
        return (
          <div key={h.id} className="card">
            <div className="name">{fmtDate(h.session_date)}</div>
            {Object.entries(byEx).map(([name, sets]) => (
              <div key={name} className="sub">
                <b>{name}</b>: {sets.sort((a, b) => a.set_number - b.set_number).map((s) => `${s.reps ?? "–"}×${s.weight ?? "BW"}`).join(", ")}
              </div>
            ))}
            {h.notes && <div className="sub italic">{h.notes}</div>}
          </div>
        );
      })}
    </div>
  );
}

function Progress({ client }) {
  const [entries, setEntries] = useState([]);
  const [best, setBest] = useState([]);
  const [weight, setWeight] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const [{ data: pe }, { data: sets }] = await Promise.all([
      supabase.from("progress_entries").select("id, weight_lbs, recorded_at").eq("user_id", client.id)
        .not("weight_lbs", "is", null).order("recorded_at", { ascending: false }).limit(12),
      supabase.from("gym_session_sets").select("exercise_name, reps, weight, gym_sessions!inner(client_id, session_date)")
        .eq("gym_sessions.client_id", client.id).not("weight", "is", null).limit(1000),
    ]);
    setEntries(pe || []);
    const map = {};
    for (const s of sets || []) {
      const b = map[s.exercise_name];
      if (!b || s.weight > b.weight || (s.weight === b.weight && (s.reps || 0) > (b.reps || 0))) {
        map[s.exercise_name] = { weight: Number(s.weight), reps: s.reps, date: s.gym_sessions.session_date };
      }
    }
    setBest(Object.entries(map).sort((a, b) => a[0].localeCompare(b[0])));
  }, [client.id]);
  useEffect(() => { load(); }, [load]);

  async function addWeight(e) {
    e.preventDefault();
    const w = Number(weight);
    if (!w || w < 50 || w > 700) { setMsg("Enter a weight in pounds."); return; }
    const { error } = await supabase.from("progress_entries").insert({ user_id: client.id, weight_lbs: w, recorded_at: new Date().toISOString() });
    if (error) { setMsg("Couldn't save the weigh-in."); return; }
    setWeight(""); setMsg("Weigh-in saved ✓"); load();
  }

  const first = entries.at(-1), latest = entries[0];
  const change = first && latest && entries.length > 1 ? (latest.weight_lbs - first.weight_lbs).toFixed(1) : null;

  return (
    <div>
      <form className="card" onSubmit={addWeight}>
        <div className="h">Weigh-in</div>
        <div className="row">
          <input className="input grow" inputMode="decimal" placeholder="Weight (lb)" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))} aria-label="Weight in pounds" />
          <button type="submit" style={{ background: GOLD }}>Save</button>
        </div>
        {msg && <p className={msg.includes("✓") ? "ok" : "error"}>{msg}</p>}
        {latest && (
          <p className="sub">Latest {Number(latest.weight_lbs)} lb on {fmtDate(latest.recorded_at)}{change !== null ? ` · ${change > 0 ? "+" : ""}${change} lb since ${fmtDate(first.recorded_at)}` : ""}</p>
        )}
        {entries.length > 1 && (
          <div className="bars" aria-label="Weight trend">
            {[...entries].reverse().map((e) => {
              const ws = entries.map((x) => Number(x.weight_lbs));
              const min = Math.min(...ws), max = Math.max(...ws);
              const h = max === min ? 50 : 15 + ((Number(e.weight_lbs) - min) / (max - min)) * 85;
              return <div key={e.id} className="bar" style={{ height: `${h}%` }} title={`${e.weight_lbs} lb`} />;
            })}
          </div>
        )}
      </form>
      <div className="card">
        <div className="h">Best lifts</div>
        {!best.length && <p className="muted">Log sessions with weights to see best lifts here.</p>}
        {best.map(([name, b]) => (
          <div key={name} className="row between line">
            <span>{name}</span><b>{b.weight} lb × {b.reps ?? "–"}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function Info({ client, onChanged }) {
  const needsEmail = !client.email || client.email.endsWith(PLACEHOLDER);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const phone = (client.phone || "").replace(/[^0-9+]/g, "");

  async function invite(e) {
    e.preventDefault();
    setBusy(true); setMsg("");
    try {
      const r = await api("/api/coach/invite-to-app", { clientId: client.id, email });
      setMsg(`${r.message} ✓`); onChanged?.();
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  return (
    <div>
      <div className="card">
        <div className="h">Contact</div>
        {client.phone ? (
          <div className="row">
            <a className="btn-outline grow" href={`tel:${phone}`}>Call {client.phone}</a>
            <a className="btn-outline grow" href={`sms:${phone}`}>Text</a>
          </div>
        ) : <p className="muted">No phone number saved.</p>}
        <p className="sub">Email: {needsEmail ? "not added yet" : client.email}</p>
        <p className="sub">Goal: {client.goal || "—"}</p>
      </div>
      <form className="card" onSubmit={invite}>
        <div className="h">Invite to the app</div>
        <p className="sub">They'll get an email link to sign in and see their workouts, progress and messages.</p>
        {needsEmail && <input className="input" type="email" required placeholder="Client's email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Client email" />}
        {msg && <p className={msg.includes("✓") ? "ok" : "error"}>{msg}</p>}
        <button type="submit" disabled={busy} style={{ background: GOLD }}>{busy ? "Sending…" : "Send sign-in link"}</button>
      </form>
    </div>
  );
}

function Styles() {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}

const CSS = `
      .capp{min-height:100vh;background:#f5f7fa!important;color:#17212f;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;max-width:640px;margin:0 auto;padding-bottom:120px}
      .capp *{box-sizing:border-box}
      .capp .top{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 16px;background:#fff;border-bottom:1px solid #e4e7ec}
      .capp .brand{font-size:11px;font-weight:900;letter-spacing:2px;color:#7b611d}
      .capp .title{font-size:22px;font-weight:900;color:#172b4d;letter-spacing:-.5px}
      .capp .back{color:#172b4d;font-weight:800;text-decoration:none;font-size:17px}
      .capp .chip{font-size:12px;font-weight:800;padding:8px 10px;border-radius:999px;border:1px solid #d0d5dd;color:#344054;background:#fff;text-decoration:none;white-space:nowrap}
      .capp .chip.on{background:#ecfdf3;border-color:#abefc6;color:#067647}
      .capp .tabs{display:flex;background:#fff;border-bottom:1px solid #e4e7ec;position:sticky;top:61px;z-index:4}
      .capp .tab{flex:1;text-align:center;padding:13px 6px;font-weight:800;font-size:14px;color:#596579;cursor:pointer;border-bottom:3px solid transparent}
      .capp .tab.on{color:#172b4d;border-bottom-color:${GOLD}}
      .capp .pad{padding:14px 16px}
      .capp .row{display:flex;gap:8px;align-items:center}
      .capp .between{justify-content:space-between}
      .capp .grow{flex:1;min-width:0}
      .capp .input{width:100%;min-height:46px;padding:10px 12px;border:1px solid #d0d5dd;border-radius:10px;font-size:16px;background:#fff;color:#17212f;margin:6px 0}
      .capp .input.date{width:auto;margin:0}
      .capp textarea.input{min-height:60px}
      .capp button,.capp .btn-gold{min-height:46px;padding:0 18px;border-radius:10px;font-weight:900;font-size:15px;color:#17212f!important;background:${GOLD}!important;border:1px solid #d5a900!important;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;width:auto}
      .capp .card button{width:100%;margin-top:6px}
      .capp .card .row button{width:auto;margin-top:0}
      .capp .btn-outline{min-height:44px;display:inline-flex;align-items:center;justify-content:center;border:1px solid #d0d5dd;border-radius:10px;color:#172b4d;font-weight:800;text-decoration:none;background:#fff}
      .capp .card{background:#fff;border:1px solid #e4e7ec;border-radius:14px;padding:14px;margin:10px 0;box-shadow:0 4px 14px rgba(16,24,40,.04)}
      .capp .h{font-weight:900;font-size:16px;color:#172b4d;margin-bottom:4px}
      .capp .mt{margin-top:18px}
      .capp .list{list-style:none;margin:8px 0 0;padding:0}
      .capp .item{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #e4e7ec;border-radius:12px;padding:12px;margin-bottom:8px;cursor:pointer}
      .capp .avatar{width:40px;height:40px;border-radius:50%;background:#172b4d;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;flex-shrink:0}
      .capp .avatar.big{width:52px;height:52px;font-size:20px}
      .capp .hero{display:flex;gap:12px;align-items:center;background:#fff}
      .capp .name{font-weight:800;color:#172b4d}
      .capp .name.big{font-size:20px}
      .capp .sub{font-size:13px;color:#596579;margin-top:2px;line-height:1.45}
      .capp .sub.strong{color:#172b4d;font-weight:700}
      .capp .italic{font-style:italic}
      .capp .muted{color:#596579;font-size:14px}
      .capp .badge{background:#d92d20;color:#fff;border-radius:999px;font-size:12px;font-weight:900;padding:2px 8px;margin-left:6px}
      .capp .link{display:inline-block;color:#7b611d;font-weight:800;text-decoration:none;padding:8px 0}
      .capp .link.small{font-size:13px}
      .capp .exercise{border-top:1px solid #eef0f3;padding-top:8px;margin-top:8px}
      .capp .sethead,.capp .setrow{display:grid;grid-template-columns:34px 1fr 1fr 28px;gap:8px;align-items:center}
      .capp .sethead span{font-size:11px;font-weight:800;color:#596579;text-transform:uppercase}
      .capp .setrow .input{margin:3px 0;text-align:center}
      .capp .setno{font-weight:900;color:#172b4d;text-align:center}
      .capp .x{color:#98a2b3;font-size:22px;text-decoration:none;text-align:center}
      .capp .error{color:#b42318;font-size:14px}
      .capp .ok{color:#067647;font-size:14px;font-weight:700}
      .capp .line{padding:8px 0;border-bottom:1px solid #f2f4f7;font-size:14px}
      .capp .bars{display:flex;align-items:flex-end;gap:4px;height:70px;margin-top:10px}
      .capp .bar{flex:1;background:#172b4d;border-radius:4px 4px 0 0;min-height:6px}
      .capp .foot{text-align:center;font-size:13px;margin-top:20px}
      .capp .foot a{color:#596579}
`;
