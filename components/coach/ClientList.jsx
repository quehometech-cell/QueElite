"use client";

import { useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function ClientList({
  clients = [],
  selectedClientId,
  onSelectClient,
  onReviewClient,
  onRemoveClient,
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const filteredClients = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return clients.filter((client) => {
      const searchableText = [
        client.full_name,
        client.email,
        client.program_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !searchValue ||
        searchableText.includes(searchValue);

      const matchesFilter =
        filter === "all" ||
        (filter === "attention" &&
          client.needs_attention) ||
        (filter === "active" &&
          client.membership_status === "active");

      return matchesSearch && matchesFilter;
    });
  }, [clients, search, filter]);

  const attentionCount = clients.filter(
    (client) => client.needs_attention
  ).length;

  return (
    <section>
      <p style={styles.goldLabel}>COACHING WORKSPACE</p>

      <h2 style={styles.title}>
        CLIENTS &amp; MY TRAINING
      </h2>

      <p style={styles.description}>
        Review client accounts or open your own training profile.
        Your coach login stays the same, and your personal workouts,
        nutrition, progress, and check-ins remain tied to your account.
      </p>

      <div style={styles.summaryGrid}>
        <Summary
          value={clients.length}
          label="TOTAL CLIENTS"
        />

        <Summary
          value={
            clients.filter(
              (client) =>
                client.membership_status === "active"
            ).length
          }
          label="ACTIVE"
        />

        <Summary
          value={attentionCount}
          label="NEEDS REVIEW"
        />
      </div>

      <div style={styles.controls}>
        <input
          type="text"
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
          placeholder="Search clients..."
          style={styles.searchInput}
        />

        <div style={styles.filters}>
          <FilterButton
            label="ALL"
            active={filter === "all"}
            onClick={() => setFilter("all")}
          />

          <FilterButton
            label="ACTIVE"
            active={filter === "active"}
            onClick={() => setFilter("active")}
          />

          <FilterButton
            label={`NEEDS REVIEW (${attentionCount})`}
            active={filter === "attention"}
            onClick={() =>
              setFilter("attention")
            }
          />
        </div>
      </div>

      {filteredClients.length === 0 ? (
        <div style={styles.emptyCard}>
          <h3 style={styles.emptyTitle}>
            No Clients Found
          </h3>

          <p style={styles.bodyText}>
            No clients match the current search or
            filter.
          </p>
        </div>
      ) : (
        <div style={styles.clientList}>
          {filteredClients.map((client) => (
            <ClientCard
              key={client.id}
              client={client}
              selected={selectedClientId === client.id}
              onClick={() => onSelectClient(client.id)}
              onReviewClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onSelectClient?.(client.id);
                onReviewClient?.(client);
              }}
              onRemoveClick={() => onRemoveClient?.(client)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ClientCard({
  client,
  selected,
  onClick,
  onReviewClick,
  onRemoveClick,
}) {
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [onboardingMessage, setOnboardingMessage] = useState("");
  const [onboardingError, setOnboardingError] = useState("");
  async function sendOnboarding() {
    if (!client.email || onboardingBusy) return;
    setOnboardingBusy(true);
    setOnboardingMessage("");
    setOnboardingError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Your session expired. Sign in again and retry.");
      const response = await fetch("/api/coach/invite-client", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ fullName: client.full_name || "", email: client.email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success || !data.emailSent) {
        throw new Error(data.error || "The onboarding email could not be sent.");
      }
      setOnboardingMessage("Onboarding link emailed to " + client.email + ".");
    } catch (error) {
      setOnboardingError(error?.message || "Unable to send onboarding email.");
    } finally {
      setOnboardingBusy(false);
    }
  }
  async function handleRemove() {
    const name = client.full_name || client.email || "this client";
    if (!window.confirm(`Remove ${name} from your coaching workspace? Their account and training history will be preserved, but they will lose access to your coaching workspace.`)) return;
    setRemoving(true);
    setRemoveError("");
    try {
      await onRemoveClick?.();
    } catch (error) {
      setRemoveError(error?.message || "Unable to remove client.");
    } finally {
      setRemoving(false);
    }
  }
  return (
    <article
      style={{
        ...styles.clientCard,
        ...(selected ? styles.clientCardSelected : {}),
      }}
    >
      <div style={styles.clientTop}>
        <div style={styles.avatar}>
          {getInitials(
            client.full_name ||
              client.email ||
              "Client"
          )}
        </div>

        <div style={styles.clientIdentity}>
          <strong style={styles.clientName}>
            {client.full_name ||
              "Get Cha Right Client"}{client.is_self_client ? " (YOU)" : ""}
          </strong>

          <span style={styles.email}>
            {client.email}
          </span>
        </div>

        <div style={styles.badges}>
          {client.is_self_client && (
            <span style={styles.activeBadge}>MY TRAINING</span>
          )}
          {!client.is_self_client && client.membership_status ===
            "active" && (
            <span style={styles.activeBadge}>
              ACTIVE
            </span>
          )}

          {client.needs_attention && (
            <button type="button" onClick={onReviewClick} style={styles.reviewBadgeButton} aria-label={`Review ${client.full_name || "client"}`}>
              REVIEW
            </button>
          )}
        </div>
      </div>

      <div style={styles.clientStats}>
        <ClientStat
          label="PROGRAM"
          value={
            client.program_name ||
            "Not Assigned"
          }
        />

        <ClientStat
          label="THIS WEEK"
          value={`${client.weekly_workouts || 0} workouts`}
        />

        <ClientStat
          label="LATEST WEIGHT"
          value={
            client.latest_weight
              ? `${client.latest_weight} lb`
              : "No entry"
          }
        />

        <ClientStat
          label="LAST CHECK-IN"
          value={
            client.last_checkin
              ? formatDate(
                  client.last_checkin
                )
              : "None"
          }
        />
      </div>

      {client.attention_reasons?.length >
        0 && (
        <div style={styles.attentionBox}>
          <strong style={styles.attentionTitle}>
            COACH REVIEW
          </strong>

          <span style={styles.attentionText}>
            {client.attention_reasons.join(
              " • "
            )}
          </span>
        </div>
      )}

      <div style={styles.cardActions}>
        <button type="button" onClick={onClick} style={styles.openClient}>
          OPEN CLIENT →
        </button>
        {client.needs_attention && (
          <button type="button" onClick={onReviewClick} style={styles.reviewAction}>
            REVIEW NOW →
          </button>
        )}
        {!client.is_self_client && client.email && (
          <button type="button" onClick={sendOnboarding} disabled={onboardingBusy} style={styles.onboardingAction}>
            {onboardingBusy ? "SENDING LINK…" : "SEND ONBOARDING LINK"}
          </button>
        )}
        {!client.is_self_client && (
          <button type="button" onClick={handleRemove} disabled={removing} style={styles.removeAction}>
            {removing ? "REMOVING…" : "REMOVE CLIENT"}
          </button>
        )}
      </div>
      {onboardingMessage && <p role="status" style={{color:"#17633a",background:"#effaf3",border:"1px solid #b9e5c8",borderRadius:8,padding:10,fontSize:12,margin:"10px 0 0"}}>{onboardingMessage}</p>}
      {onboardingError && <p role="alert" style={{color:"#8f2424",background:"#17212f1f1",border:"1px solid #f2caca",borderRadius:8,padding:10,fontSize:12,margin:"10px 0 0"}}>{onboardingError}</p>}
      {removeError && <p role="alert" style={{color:"#ff9b91",fontSize:12,margin:"10px 0 0"}}>{removeError}</p>}
    </article>
  );
}

function ClientStat({ label, value }) {
  return (
    <div style={styles.clientStat}>
      <span style={styles.statLabel}>
        {label}
      </span>

      <strong style={styles.statText}>
        {value}
      </strong>
    </div>
  );
}

function Summary({ value, label }) {
  return (
    <div style={styles.summaryCard}>
      <strong style={styles.summaryValue}>
        {value}
      </strong>

      <span style={styles.summaryLabel}>
        {label}
      </span>
    </div>
  );
}

function FilterButton({
  label,
  active,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={
        active
          ? styles.filterActive
          : styles.filterButton
      }
    >
      {label}
    </button>
  );
}

function getInitials(value) {
  const parts = value
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 1) {
    return parts[0]
      .slice(0, 2)
      .toUpperCase();
  }

  return `${parts[0][0]}${
    parts[parts.length - 1][0]
  }`.toUpperCase();
}

function formatDate(value) {
  if (!value) return "";

  return new Date(value).toLocaleDateString(
    undefined,
    {
      month: "short",
      day: "numeric",
      year: "numeric",
    }
  );
}

const styles = {
  goldLabel: {
    color: "#b88718",
    fontWeight: "900",
    letterSpacing: "1.5px",
    fontSize: "11px",
    margin: 0,
  },

  title: {
    color: "#17212f",
    fontSize: "clamp(32px, 6vw, 52px)",
    margin: "8px 0 10px",
  },

  description: {
    color: "#667085",
    lineHeight: 1.6,
    maxWidth: "800px",
    marginBottom: "25px",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "12px",
    marginBottom: "22px",
  },

  summaryCard: {
    background: "#17212f",
    border: "1px solid #e4e7ec",
    borderRadius: "13px",
    padding: "18px",
    display: "flex",
    flexDirection: "column",
  },

  summaryValue: {
    color: "#b88718",
    fontSize: "28px",
  },

  summaryLabel: {
    color: "#667085",
    fontSize: "9px",
    marginTop: "4px",
    fontWeight: "900",
  },

  controls: {
    background: "#17212f",
    border: "1px solid #e4e7ec",
    borderRadius: "14px",
    padding: "15px",
    marginBottom: "20px",
  },

  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    background: "#17212f",
    color: "#17212f",
    border: "1px solid #e4e7ec",
    borderRadius: "9px",
    padding: "14px",
    outline: "none",
    fontSize: "14px",
  },

  filters: {
    display: "flex",
    flexWrap: "wrap",
    gap: "7px",
    marginTop: "12px",
  },

  filterButton: {
    background: "#17212f",
    color: "#667085",
    border: "1px solid #e4e7ec",
    borderRadius: "20px",
    padding: "8px 11px",
    cursor: "pointer",
    fontSize: "9px",
    fontWeight: "900",
  },

  filterActive: {
    background: "#b88718",
    color: "#17212f",
    border: "1px solid #b88718",
    borderRadius: "20px",
    padding: "8px 11px",
    cursor: "pointer",
    fontSize: "9px",
    fontWeight: "900",
  },

  clientList: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },

  clientCard: {
    width: "100%",
    boxSizing: "border-box",
    background: "#17212f",
    color: "#17212f",
    border: "1px solid #e4e7ec",
    borderRadius: "15px",
    padding: "20px",
    textAlign: "left",
  },

  clientCardSelected: {
    border: "1px solid #b88718",
  },

  clientTop: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  avatar: {
    width: "44px",
    height: "44px",
    minWidth: "44px",
    borderRadius: "50%",
    background: "#b88718",
    color: "#17212f",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "900",
  },

  clientIdentity: {
    flex: 1,
    minWidth: 0,
  },

  clientName: {
    display: "block",
    color: "#17212f",
    fontSize: "15px",
  },

  email: {
    display: "block",
    color: "#667085",
    fontSize: "11px",
    marginTop: "3px",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },

  badges: {
    display: "flex",
    gap: "5px",
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },

  activeBadge: {
    background: "#2b2615",
    color: "#b88718",
    border: "1px solid #d9b45d",
    borderRadius: "20px",
    padding: "6px 9px",
    fontSize: "8px",
    fontWeight: "900",
    letterSpacing: ".4px",
    whiteSpace: "nowrap",
  },

  reviewBadgeButton: {
    appearance: "none",
    background: "#b88718",
    color: "#17212f",
    border: "1px solid #b88718",
    borderRadius: "20px",
    padding: "7px 11px",
    minHeight: "36px",
    fontSize: "10px",
    fontWeight: "900",
    cursor: "pointer",
    touchAction: "manipulation",
  },

  clientStats: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(130px, 1fr))",
    gap: "8px",
    marginTop: "16px",
  },

  clientStat: {
    background: "#17212f",
    borderRadius: "8px",
    padding: "11px",
    display: "flex",
    flexDirection: "column",
  },

  statLabel: {
    color: "#667085",
    fontSize: "9px",
    fontWeight: "900",
  },

  statText: {
    color: "#17212f",
    fontSize: "11px",
    marginTop: "4px",
  },

  attentionBox: {
    background: "#17212f",
    borderLeft: "3px solid #b88718",
    padding: "12px",
    marginTop: "14px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },

  attentionTitle: {
    color: "#b88718",
    fontSize: "9px",
  },

  attentionText: {
    color: "#667085",
    fontSize: "10px",
    lineHeight: 1.5,
  },

  cardActions: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "15px",
  },

  openClient: {
    minHeight: "44px",
    touchAction: "manipulation",
    color: "#b88718",
    background: "transparent",
    border: "1px solid #b88718",
    borderRadius: "8px",
    padding: "10px 13px",
    fontWeight: "900",
    fontSize: "10px",
    cursor: "pointer",
  },

  reviewAction: {
    minHeight: "44px",
    touchAction: "manipulation",
    color: "#17212f",
    background: "#b88718",
    border: "1px solid #b88718",
    borderRadius: "8px",
    padding: "10px 13px",
    fontWeight: "900",
    fontSize: "10px",
    cursor: "pointer",
  },

  onboardingAction: {
    minHeight: "44px",
    touchAction: "manipulation",
    color: "#b7f0c8",
    background: "#172a20",
    border: "1px solid #32734b",
    borderRadius: "8px",
    padding: "10px 13px",
    fontWeight: "900",
    fontSize: "10px",
    cursor: "pointer",
  },

  removeAction: {
    minHeight: "44px",
    touchAction: "manipulation",
    color: "#ffaaa0",
    background: "transparent",
    border: "1px solid #8d4039",
    borderRadius: "8px",
    padding: "10px 13px",
    fontWeight: "900",
    fontSize: "10px",
    cursor: "pointer",
  },

  emptyCard: {
    background: "#17212f",
    border: "1px solid #e4e7ec",
    borderRadius: "14px",
    padding: "25px",
  },

  emptyTitle: {
    color: "#17212f",
    marginTop: 0,
  },

  bodyText: {
    color: "#667085",
    lineHeight: 1.6,
  },
};
