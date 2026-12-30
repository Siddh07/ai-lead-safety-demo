import React, { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useAuth } from "../lib/auth";
import { ApiError } from "../lib/api";
import { BrandMark } from "../components/StatusBadge";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Backend unreachable. Start the Express server and retry.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="atmos-landing-bg flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link
          to="/"
          className="mb-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
          style={{
            backgroundColor: "var(--surface-pill)",
            color: "var(--ink)",
            border: "1px solid var(--line-glass)",
          }}
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
          Back to landing
        </Link>

        <div className="glass-card overflow-hidden">
          <div
            className="flex items-center gap-3 px-6 py-5"
            style={{ borderBottom: "1px solid var(--line)" }}
          >
            <BrandMark />
            <div>
              <h1 className="text-lg font-medium">Admin sign in</h1>
              <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                Protected CRM and draft approval console
              </p>
            </div>
          </div>

          <div className="p-6">
            {error && (
              <div
                className="mb-4 flex items-start gap-2 rounded-[var(--radius-md)] border p-3 text-xs"
                style={{
                  backgroundColor: "var(--danger-wash)",
                  borderColor: "var(--danger-line)",
                  color: "var(--danger)",
                }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink)" }}
                >
                  Admin email
                </label>
                <input
                  id="login-email"
                  type="email"
                  className="field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@demo.local"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink)" }}
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  className="field"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary h-10 w-full"
              >
                {submitting ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>

          <div
            className="px-6 py-3.5 text-xs leading-relaxed"
            style={{
              backgroundColor: "var(--surface-subtle)",
              borderTop: "1px solid var(--line)",
              color: "var(--ink-secondary)",
            }}
          >
            Seeded locally from <code className="mono-data">ADMIN_EMAIL</code> and{" "}
            <code className="mono-data">ADMIN_PASSWORD</code> in{" "}
            <code className="mono-data">.env</code> (stored hashed with bcrypt).
          </div>
        </div>
      </div>
    </div>
  );
}
