"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { VALID_PACKAGE_KEYS as VALID_PACKAGES } from "../../lib/packages.js";

const RESET_REDIRECT_URL =
  "https://www.getcharightfitness.com/reset-password";


export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");
  const [selectedPackage, setSelectedPackage] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const packageWeeks = params.get("package");

    if (packageWeeks && VALID_PACKAGES.includes(packageWeeks)) {
      setSelectedPackage(packageWeeks);
    }
  }, []);

  async function handleLogin(e) {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setMessageType("error");

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    if (data?.user) {
      /*
        If the customer came here while purchasing a coaching package,
        continue that purchase instead of sending them to /members.
      */
      if (selectedPackage) {
        window.location.href = `/checkout?package=${selectedPackage}`;
        return;
      }

      let { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      const coachMeta = data.user.user_metadata || {};
      if (coachMeta.account_type === "coach" && !["coach", "admin"].includes(profile?.role)) {
        const plan = ["starter", "coach", "pro", "studio"].includes(coachMeta.coach_plan)
          ? coachMeta.coach_plan
          : "starter";
        const setupResponse = await fetch("/api/coach/setup", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({
            fullName: coachMeta.full_name || data.user.email,
            businessName: coachMeta.business_name || "My Coaching Business",
            plan,
          }),
        });
        if (!setupResponse.ok) {
          const setupResult = await setupResponse.json().catch(() => ({}));
          setMessage(setupResult.error || "Unable to finish coach account setup.");
          setLoading(false);
          return;
        }
        const subscriptionResponse = await fetch("/api/create-coach-subscription", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({ plan }),
        });
        const subscriptionResult = await subscriptionResponse.json().catch(() => ({}));
        if (!subscriptionResponse.ok || !subscriptionResult.url) {
          setMessage(subscriptionResult.error || "Unable to start your coach trial.");
          setLoading(false);
          return;
        }
        window.location.href = subscriptionResult.url;
        return;
      }

      if (["coach", "admin"].includes(profile?.role)) {
        const next = new URLSearchParams(window.location.search).get("next");
        router.replace(next === "/coach/app" ? "/coach/app" : "/coach");
      } else {
        const { data: workspaceClient } = await supabase
          .from("workspace_members")
          .select("id")
          .eq("user_id", data.user.id)
          .eq("workspace_role", "client")
          .eq("status", "active")
          .maybeSingle();
        router.replace(workspaceClient ? "/coach-client" : "/members");
      }
      router.refresh();
      return;
    }

    setLoading(false);
  }

  async function handleForgotPassword() {
    const cleanEmail = email.trim();

    setMessage("");

    if (!cleanEmail) {
      setMessageType("error");
      setMessage(
        "Enter your email address above, then select Forgot Password."
      );
      return;
    }

    setResetLoading(true);
    setMessageType("error");

    const { error } = await supabase.auth.resetPasswordForEmail(
      cleanEmail,
      {
        redirectTo: RESET_REDIRECT_URL,
      }
    );

    if (error) {
      setMessage(error.message);
      setResetLoading(false);
      return;
    }

    setMessageType("success");
    setMessage(
      "Password reset email sent. Check your inbox and follow the link to create a new password."
    );
    setResetLoading(false);
  }

  const busy = loading || resetLoading;

  return (
    <main
      className="gcr-login-page"
      style={{
        minHeight: "100vh",
        background: "#050505",
        color: "#FFFFFF",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "20px",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "460px",
          background: "#111111",
          border: "1px solid #2A2A2A",
          borderRadius: "16px",
          padding: "clamp(22px, 6vw, 36px)",
          boxSizing: "border-box",
        }}
      >
        <p
          style={{
            color: "#F4C20D",
            fontWeight: "800",
            letterSpacing: "2px",
            fontSize: "13px",
          }}
        >
          GET CHA RIGHT FITNESS
        </p>

        <h1
          style={{
            fontSize: "38px",
            margin: "8px 0",
          }}
        >
          MEMBER & COACH LOGIN
        </h1>

        <p
          style={{
            color: "#BDBDBD",
            marginBottom: "28px",
            lineHeight: "1.6",
          }}
        >
          {selectedPackage
            ? "Sign in to continue with your selected coaching package."
            : "Sign in to access your training, nutrition, progress, and coaching."}
        </p>

        <form
          onSubmit={handleLogin}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          <label
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              fontWeight: "600",
            }}
          >
            Email

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={busy}
              style={{
                background: "#050505",
                color: "#FFFFFF",
                border: "1px solid #2A2A2A",
                borderRadius: "8px",
                padding: "14px",
                fontSize: "16px",
              }}
            />
          </label>

          <label
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              fontWeight: "600",
            }}
          >
            Password

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              disabled={busy}
              style={{
                background: "#050505",
                color: "#FFFFFF",
                border: "1px solid #2A2A2A",
                borderRadius: "8px",
                padding: "14px",
                fontSize: "16px",
              }}
            />
          </label>

          <button
            type="button"
            onClick={handleForgotPassword}
            disabled={busy}
            style={{
              alignSelf: "flex-end",
              background: "transparent",
              border: "none",
              color: "#F4C20D",
              padding: 0,
              fontWeight: "800",
              cursor: busy ? "not-allowed" : "pointer",
              fontSize: "14px",
            }}
          >
            {resetLoading ? "SENDING..." : "FORGOT PASSWORD?"}
          </button>

          {message && (
            <p
              style={{
                color:
                  messageType === "success"
                    ? "#F4C20D"
                    : "#ff6b6b",
                margin: 0,
                lineHeight: "1.5",
              }}
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            style={{
              background: "#F4C20D",
              color: "#050505",
              border: "none",
              borderRadius: "8px",
              padding: "16px",
              fontWeight: "900",
              fontSize: "16px",
              cursor: busy ? "not-allowed" : "pointer",
              marginTop: "5px",
              opacity: busy ? 0.7 : 1,
            }}
          >
            {loading
              ? "SIGNING IN..."
              : selectedPackage
                ? "SIGN IN & CONTINUE"
                : "SIGN IN"}
          </button>
        </form>

        <a
          href="/"
          style={{
            display: "block",
            color: "#BDBDBD",
            textAlign: "center",
            marginTop: "22px",
            textDecoration: "none",
          }}
        >
          ← Back to Get Cha Right Fitness
        </a>
      </div>
    </main>
  );
}
