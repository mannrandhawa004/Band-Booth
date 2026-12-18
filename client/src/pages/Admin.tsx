import { useState } from "react";
import { LogOut, ShieldCheck } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import LiveAdmin from "./LiveAdmin";
import { signOutAuth, useAccountUser } from "../utils/auth";


export default function AdminPage() {
  const user = useAccountUser();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  if (user === undefined) return <p className="page-width admin-session-status" role="status">Checking your session…</p>;
  if (user === null) return <Navigate to="/account" replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;

  async function signOut() {
    setPending(true);
    setError("");
    try {
      await signOutAuth();
    } catch {
      setError("Could not sign out. Please try again.");
      setPending(false);
    }
  }

  const initials = (user.name || user.email || "A")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="admin-shell">
      <header className="admin-bar">
        <div className="page-width admin-bar-inner">
          <div className="admin-brand">
            <Link to="/" className="admin-brand-link">The Band Booth</Link>
            <span className="admin-badge">
              <ShieldCheck size={13} aria-hidden="true" />
              Admin Portal
            </span>
          </div>
          <nav aria-label="Admin account" className="admin-account-nav">
            <Link to="/account" className="admin-user-chip">
              <span className="admin-user-avatar" aria-hidden="true">{initials || "A"}</span>
              <span className="admin-user-meta">
                <strong>Administrator</strong>
                <small>{user.email}</small>
              </span>
            </Link>
            <button type="button" className="button button-dark admin-signout-btn" onClick={signOut} disabled={pending}>
              <LogOut size={15} aria-hidden="true" />
              {pending ? "Signing out…" : "Sign out"}
            </button>
          </nav>
        </div>
        {error && <p className="page-width admin-bar-error" role="alert">{error}</p>}
      </header>

      <LiveAdmin />
    </div>
  );
}
