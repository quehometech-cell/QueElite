"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, isIOS, pushStatus } from "../lib/pushClient";

/* "Turn on alerts" card for members: hear about coach replies and new workouts. */
export default function NotifyToggle({ userId }) {
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");

  useEffect(() => { pushStatus().then(setStatus).catch(() => setStatus("unsupported")); }, []);

  if (status === "loading" || status === "unsupported") return null;

  async function toggle() {
    setError("");
    try { setStatus(status === "on" ? await disablePush() : await enablePush(userId)); }
    catch (e) { setError(e.message || "Couldn't turn on alerts."); }
  }

  const box = { background: "#fff", border: "1px solid #e4e7ec", borderRadius: 12, padding: "12px 14px", margin: "0 0 12px", display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" };
  const text = { color: "#344054", fontSize: 14, lineHeight: 1.45, margin: 0, flex: "1 1 200px" };

  if (status === "needs-install") {
    return <div style={box}><p style={text}>🔔 To get alerts when Coach Que replies, add this site to your Home Screen{isIOS() ? " (Share → Add to Home Screen)" : ""}, then open it from there.</p></div>;
  }
  if (status === "blocked") {
    return <div style={box}><p style={text}>🔕 Alerts are blocked. Turn on notifications for this site in your phone's settings.</p></div>;
  }
  return (
    <div style={box}>
      <p style={text}>{status === "on" ? "🔔 Alerts are on. You'll be notified when Coach Que replies." : "🔔 Get an alert when Coach Que replies."}</p>
      <a href="#" onClick={(e) => { e.preventDefault(); toggle(); }}
         style={{ fontWeight: 800, fontSize: 14, color: "#7b611d", textDecoration: "none", padding: "8px 0" }}>
        {status === "on" ? "Turn off" : "Turn on alerts"}
      </a>
      {error && <p style={{ ...text, color: "#b42318", flexBasis: "100%" }}>{error}</p>}
    </div>
  );
}
