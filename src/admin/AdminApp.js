
import React, { useEffect, useState } from "react";
import { AdminProvider, useAdmin } from "./AdminContext";
import ConversationsPanel from "./ConversationsPanel";
import ChatPanel from "./ChatPanel";
import "./Admin.css";

// Your separate Render authentication service
const AUTH_API = "https://blits-cs-auth.onrender.com";

function AdminAppInner() {
  const { setActiveConversation } = useAdmin();

  useEffect(() => {
    function syncFromPath() {
      try {
        const path = window.location.pathname || "";
        const match = path.match(/\/admin\/chat\/([^/]+)/);

        if (match && match[1]) {
          setActiveConversation(decodeURIComponent(match[1]));
        }
      } catch (e) {
        console.warn("Failed to sync path to active conversation", e);
      }
    }

    syncFromPath();

    const onPop = () => syncFromPath();
    window.addEventListener("popstate", onPop);

    return () => window.removeEventListener("popstate", onPop);
  }, [setActiveConversation]);

  return (
    <div
      className="admin-container"
      style={{
        display: "flex",
        alignItems: "stretch",
        height: "100vh"
      }}
    >
      <ConversationsPanel />
      <div className="admin-main" style={{ flex: 1, minWidth: 0 }}>
        <ChatPanel />
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [showModal, setShowModal] = useState(false);

  // Verify the server-side session when the admin page loads.
  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const response = await fetch(`${AUTH_API}/api/admin/session`, {
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json"
          }
        });

        const data = await response.json();

        if (!cancelled) {
          setIsAuthenticated(
            response.ok && data.authenticated === true
          );
        }
      } catch (error) {
        console.error("Session check failed:", error);

        if (!cancelled) {
          setIsAuthenticated(false);
        }
      } finally {
        if (!cancelled) {
          setCheckingSession(false);
        }
      }
    }

    checkSession();

    return () => {
      cancelled = true;
    };
  }, []);

  // Background image path (from public folder).
  const backgroundImageUrl = encodeURI(
    "/ChatGPT Image Dec 6, 2025, 06_09_52 AM.png"
  );

  // Authenticate using the backend.
  async function handleLogin(e) {
    if (e && typeof e.preventDefault === "function") {
      e.preventDefault();
    }

    if (loginLoading) return;

    setLoginLoading(true);
    setLoginError("");

    const username =
      document.getElementById("modal-admin-username")?.value?.trim() || "";

    const password =
      document.getElementById("modal-admin-password")?.value || "";

    if (!username || !password) {
      setLoginError("Username and password are required.");
      setLoginLoading(false);
      return;
    }

    try {
      const response = await fetch(`${AUTH_API}/api/admin/login`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.authenticated !== true) {
        setLoginError(
          data.error || "Incorrect username or password."
        );
        return;
      }

      // Confirm the new session with the server before opening the dashboard.
      const sessionResponse = await fetch(
        `${AUTH_API}/api/admin/session`,
        {
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json"
          }
        }
      );

      const sessionData = await sessionResponse.json();

      if (!sessionResponse.ok || sessionData.authenticated !== true) {
        setLoginError("Login succeeded, but the session could not be verified. Please try again.");
        return;
      }

      setIsAuthenticated(true);
      setShowModal(false);

      const passwordInput = document.getElementById(
        "modal-admin-password"
      );

      if (passwordInput) {
        passwordInput.value = "";
      }
    } catch (error) {
      console.error("Admin login failed:", error);
      setLoginError(
        "Unable to connect to the authentication server. Please try again."
      );
    } finally {
      setLoginLoading(false);
    }
  }

  // Destroy the server-side session.
  async function handleLogout() {
    try {
      await fetch(`${AUTH_API}/api/admin/logout`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json"
        }
      });
    } catch (error) {
      console.error("Admin logout request failed:", error);
    } finally {
      setIsAuthenticated(false);
      setShowModal(false);
    }
  }

  // Avoid displaying the dashboard until the server checks the session.
  if (checkingSession) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b1220",
          color: "#fff",
          fontFamily: "Arial, sans-serif"
        }}
      >
        Checking administrator session...
      </div>
    );
  }

  // Authenticated administrator dashboard.
  if (isAuthenticated) {
    return (
      <>
        <div
          style={{
            position: "absolute",
            right: 12,
            top: 12,
            zIndex: 1000
          }}
        >
          <button
            onClick={handleLogout}
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              background: "#ef4444",
              color: "#fff",
              border: "none",
              cursor: "pointer",
              fontSize: 13,
              boxShadow: "0 6px 18px rgba(0,0,0,0.12)"
            }}
          >
            Logout
          </button>
        </div>

        <AdminProvider>
          <AdminAppInner />
        </AdminProvider>
      </>
    );
  }

  // Administrator landing page.
  return (
    <div
      style={{
        minHeight: "100vh",
        position: "relative",
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
      }}
    >
      {/* Background */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          backgroundImage: `linear-gradient(rgba(7,12,25,0.62), rgba(7,12,25,0.62)), url("${backgroundImageUrl}")`,
          backgroundSize: "cover",
          backgroundPosition: "center center",
          zIndex: -1,
          filter: "saturate(1.02) contrast(1.03)"
        }}
      />

      {/* Responsive tweaks */}
      <style>{`
        @media (max-width: 900px) {
          .hero-grid { grid-template-columns: 1fr; padding: 20px; }
          .hero-left { text-align: center; }
        }
      `}</style>

      {/* Header */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "22px 28px",
          color: "#fff"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: "linear-gradient(135deg,#2563eb,#06b6d4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontWeight: 800,
              boxShadow: "0 10px 30px rgba(37,99,235,0.18)"
            }}
          >
            SC
          </div>

          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>
              Stacks Chat
            </div>
            <div style={{ fontSize: 12, opacity: 0.95 }}>
              Admin Portal
            </div>
          </div>
        </div>

        <button
          onClick={() => setShowModal(true)}
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            background: "rgba(255,255,255,0.10)",
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.10)",
            cursor: "pointer",
            fontWeight: 700,
            boxShadow: "0 8px 20px rgba(0,0,0,0.14)"
          }}
        >
          Sign in
        </button>
      </header>

      {/* Main landing content */}
      <main
        style={{
          display: "flex",
          justifyContent: "center",
          padding: "36px 20px 60px"
        }}
      >
        <div
          className="hero-grid"
          style={{
            width: "100%",
            maxWidth: 1100,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 32,
            alignItems: "center"
          }}
        >
          <div className="hero-left" style={{ color: "#fff" }}>
            <h1 style={{ margin: 0, fontSize: 36, fontWeight: 800 }}>
              Welcome to your admin workspace
            </h1>

            <p
              style={{
                marginTop: 12,
                fontSize: 16,
                color: "rgba(255,255,255,0.92)",
                maxWidth: 680
              }}
            >
              Monitor conversations, assist users, and moderate content
              with ease. Use the sign-in button to continue to the admin
              workspace.
            </p>

            <div
              style={{
                display: "flex",
                gap: 18,
                marginTop: 22,
                flexWrap: "wrap"
              }}
            >
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.06)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 18
                  }}
                >
                  ⚡
                </div>

                <div>
                  <div style={{ fontWeight: 700 }}>Real-time</div>
                  <div style={{ color: "rgba(255,255,255,0.85)" }}>
                    Instant conversation updates
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.06)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 18
                  }}
                >
                  🔒
                </div>

                <div>
                  <div style={{ fontWeight: 700 }}>Controls</div>
                  <div style={{ color: "rgba(255,255,255,0.85)" }}>
                    Block, remove, and manage interactions
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: 420,
                borderRadius: 14,
                padding: 24,
                background:
                  "linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))",
                border: "1px solid rgba(255,255,255,0.06)",
                boxShadow: "0 18px 50px rgba(2,6,23,0.55)",
                color: "#fff",
                textAlign: "center"
              }}
            >
              <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>
                Ready to manage
              </div>

              <div
                style={{
                  color: "rgba(255,255,255,0.88)",
                  marginBottom: 14
                }}
              >
                Click the Sign in button at the top-right to open the
                secure sign-in dialog.
              </div>

              <button
                onClick={() => setShowModal(true)}
                style={{
                  padding: "12px 18px",
                  borderRadius: 10,
                  background: "linear-gradient(90deg,#06b6d4,#2563eb)",
                  color: "#071035",
                  border: "none",
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 12px 32px rgba(6,182,212,0.12)"
                }}
              >
                Open sign-in
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer
        style={{
          textAlign: "center",
          padding: "18px 20px",
          color: "rgba(255,255,255,0.9)",
          fontSize: 13
        }}
      >
        © {new Date().getFullYear()} Stacks Chat — Admin
      </footer>

      {/* Administrator login modal */}
      {showModal && (
        <div
          onClick={() => {
            if (!loginLoading) setShowModal(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(2,6,23,0.68)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2200
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 420,
              maxWidth: "92%",
              background: "#0b1220",
              borderRadius: 12,
              padding: 22,
              boxShadow: "0 30px 70px rgba(2,6,23,0.6)",
              border: "1px solid rgba(255,255,255,0.04)",
              color: "#fff"
            }}
          >
            <h3 style={{ margin: "0 0 8px 0" }}>
              Administrator sign in
            </h3>

            <div
              style={{
                marginBottom: 12,
                color: "rgba(255,255,255,0.75)",
                fontSize: 13
              }}
            >
              Use your administrator credentials.
            </div>

            <form onSubmit={handleLogin}>
              <div style={{ marginBottom: 10 }}>
                <input
                  id="modal-admin-username"
                  name="username"
                  autoComplete="username"
                  placeholder="Username"
                  required
                  disabled={loginLoading}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid rgba(255,255,255,0.06)",
                    background: "rgba(255,255,255,0.02)",
                    color: "#fff",
                    outline: "none",
                    fontSize: 14
                  }}
                />
              </div>

              <div style={{ marginBottom: 10 }}>
                <input
                  id="modal-admin-password"
                  name="password"
                  autoComplete="current-password"
                  placeholder="Password"
                  type="password"
                  required
                  disabled={loginLoading}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid rgba(255,255,255,0.06)",
                    background: "rgba(255,255,255,0.02)",
                    color: "#fff",
                    outline: "none",
                    fontSize: 14
                  }}
                />
              </div>

              {loginError && (
                <div
                  role="alert"
                  style={{ color: "#ff8b8b", marginBottom: 10 }}
                >
                  {loginError}
                </div>
              )}

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="submit"
                  disabled={loginLoading}
                  style={{
                    flex: 1,
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "linear-gradient(90deg,#06b6d4,#2563eb)",
                    color: "#071035",
                    border: "none",
                    fontWeight: 700,
                    cursor: loginLoading ? "wait" : "pointer",
                    opacity: loginLoading ? 0.7 : 1
                  }}
                >
                  {loginLoading ? "Signing in..." : "Sign in"}
                </button>

                <button
                  type="button"
                  disabled={loginLoading}
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "transparent",
                    color: "#fff",
                    border: "1px solid rgba(255,255,255,0.06)",
                    cursor: "pointer",
                    fontWeight: 700
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
