"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function OwnerNotifications() {
  const [items, setItems] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [readIds, setReadIds] = useState([]);
  const [dismissedIds, setDismissedIds] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { try { setReadIds(JSON.parse(localStorage.getItem("gcr-notifications-read") || "[]")); setDismissedIds(JSON.parse(localStorage.getItem("gcr-notifications-dismissed") || "[]")); } catch {} }, []);
  const markRead = (id) => setReadIds(previous => { const next = [...new Set([...previous, id])]; localStorage.setItem("gcr-notifications-read", JSON.stringify(next)); return next; });
  const dismiss = (id) => setDismissedIds(previous => { const next = [...new Set([...previous, id])]; localStorage.setItem("gcr-notifications-dismissed", JSON.stringify(next)); return next; });
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: { session }, error: authError } = await supabase.auth.getSession();
      if (authError || !session?.access_token) throw new Error("Sign in again to view notifications.");
      const response = await fetch("/api/owner-notifications", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load notifications.");
      setItems(result.notifications || []); setEmailConfigured(result.emailConfigured);
    } catch (e) { setError(e.message || "Unable to load notifications."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [load]);
  const visible = items.filter(item => !dismissedIds.includes(item.id));
  const unread = visible.filter(item => !readIds.includes(item.id)).length;
  const pending = visible.filter(item => item.status === "pending").length;
  const clearRead = () => { const next = [...new Set([...dismissedIds, ...visible.filter(item=>readIds.includes(item.id)).map(item=>item.id)])]; localStorage.setItem("gcr-notifications-dismissed", JSON.stringify(next)); setDismissedIds(next); };
  return <section aria-label="Owner notifications" style={{background:"#17212f",border:"1px solid #e4e7ec",borderRadius:12,padding:18,margin:"18px 0",color:"#17212f"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
      <div><h2 style={{margin:"0 0 5px",fontSize:20}}>Notifications {unread>0&&<span style={{color:"#17212f"}}>({unread} unread) </span>}{pending>0&&<span style={{color:"#b88718"}}>({pending} email queued)</span>}</h2><p style={{margin:0,color:"#667085",fontSize:14}}>Owner account alerts, including new client signups. Email queued is a delivery status, not an approval request. Click any notification to view its details.</p></div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button type="button" onClick={clearRead} disabled={!visible.some(item=>readIds.includes(item.id))} style={{background:"#f8fafc",color:"#17212f",border:"1px solid #cfd5dd",borderRadius:7,padding:"10px 14px",cursor:"pointer"}}>Clear All Read</button><button type="button" onClick={load} disabled={loading} style={{background:"#f8fafc",color:"#17212f",border:"1px solid #cfd5dd",borderRadius:7,padding:"10px 14px",cursor:"pointer"}}>{loading?"Refreshing…":"Refresh"}</button></div>
    </div>
    {!emailConfigured&&<p role="status" style={{padding:12,background:"#241d08",borderRadius:8,color:"#f5d56a",lineHeight:1.5}}>Email delivery is not configured in production. Alerts stay visible here; add the Brevo API key to Vercel to send them by email.</p>}
    {error&&<p role="alert">{error}</p>}
    {!loading&&!error&&!visible.length&&<p style={{color:"#667085"}}>No notifications yet.</p>}
    <div style={{display:"grid",gap:10,marginTop:12}}>{visible.map(item=><article key={item.id} style={{padding:12,border:"1px solid #e4e7ec",borderRadius:8}}>
      <button type="button" onClick={()=>{setExpanded(v=>({...v,[item.id]:!v[item.id]})); markRead(item.id);}} aria-expanded={Boolean(expanded[item.id])} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,width:"100%",background:"transparent",color:"#17212f",border:0,padding:8,textAlign:"left",cursor:"pointer",flexWrap:"wrap"}}>
        <strong>{!readIds.includes(item.id)?"● ":""}{item.subject}</strong>
        <span style={{display:"inline-flex",alignItems:"center",gap:5,background:item.status==="pending"?"#3a2f0b":item.status==="sent"?"#12351f":"#3b1717",color:item.status==="pending"?"#FFD84D":item.status==="sent"?"#9BE7B0":"#FFB4AB",border:`1px solid ${item.status==="pending"?"#9b7914":item.status==="sent"?"#32734b":"#8a3939"}`,borderRadius:999,padding:"7px 11px",fontSize:12,fontWeight:800,whiteSpace:"nowrap"}}>{item.status==="pending"?"PENDING · EMAIL QUEUED":item.status==="sent"?"EMAIL SENT":"EMAIL FAILED"} · {expanded[item.id]?"Hide details ▲":"View details ▼"}</span>
      </button>
      <div style={{display:"flex",gap:8,padding:"5px 8px"}}>{!readIds.includes(item.id)&&<button type="button" onClick={()=>markRead(item.id)} style={{background:"#f8fafc",color:"#17212f",border:"1px solid #cfd5dd",padding:"6px 10px",borderRadius:6,cursor:"pointer"}}>Mark as Read</button>}<button type="button" onClick={()=>dismiss(item.id)} style={{background:"#f8fafc",color:"#17212f",border:"1px solid #cfd5dd",padding:"6px 10px",borderRadius:6,cursor:"pointer"}}>Dismiss</button></div>
      {expanded[item.id]&&<div style={{padding:"4px 8px 8px"}}><p style={{whiteSpace:"pre-line",lineHeight:1.5,color:"#ccc",margin:"8px 0"}}>{item.body}</p>{item.last_error&&<p style={{color:"#f5a79c"}}>Delivery issue: {item.last_error}</p>}<small style={{display:"block",color:"#475467",fontSize:12,fontWeight:600,marginTop:8}}>{new Date(item.created_at).toLocaleString()}</small></div>}
    </article>)}</div>
  </section>;
}
