import React, { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  GitBranch,
  Settings,
  ExternalLink,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../lib/auth";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/workflows", label: "Workflows", icon: GitBranch },
  { to: "/settings", label: "System", icon: Settings },
];

export function AdminLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navContent = (
    <div className="flex h-full flex-col">
      <div
        className="px-4 py-4"
        style={{ borderBottom: "1px solid var(--line)" }}
      >
        <Link
          to="/dashboard"
          className="flex items-center gap-2.5 rounded-[var(--radius-sm)]"
          onClick={() => setMobileOpen(false)}
        >
          <span className="brand-mark">LW</span>
          <div className="min-w-0">
            <div
              className="truncate text-sm font-semibold"
              style={{ fontFamily: "var(--font-display)", color: "var(--ink)" }}
            >
              AI Lead Workflow
            </div>
            <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Demo console
            </div>
          </div>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className="flex h-9 items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-sm font-medium transition-colors"
            style={({ isActive }) => ({
              backgroundColor: isActive ? "var(--surface-subtle)" : "transparent",
              color: isActive ? "var(--ink)" : "var(--ink-secondary)",
            })}
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div
        className="space-y-3 p-4"
        style={{ borderTop: "1px solid var(--line)" }}
      >
        <div
          className="rounded-[var(--radius-sm)] px-3 py-2 text-xs leading-snug"
          style={{
            backgroundColor: "var(--gate-wash)",
            color: "var(--gate)",
            border: "1px solid var(--gate-line)",
          }}
        >
          <div className="font-medium">Demo mode</div>
          <div className="mt-0.5">Mock AI and simulated email</div>
        </div>

        <Link
          to="/"
          className="flex h-8 items-center gap-2 rounded-[var(--radius-sm)] px-2 text-xs font-medium transition-colors hover:bg-[var(--surface-subtle)]"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          Public landing page
        </Link>

        <div
          className="flex items-center justify-between gap-2 pt-3"
          style={{ borderTop: "1px solid var(--line)" }}
        >
          <div className="min-w-0">
            <div
              className="truncate text-xs font-medium"
              style={{ color: "var(--ink)" }}
            >
              {user?.name ?? "Demo Admin"}
            </div>
            <div
              className="truncate text-xs"
              style={{ color: "var(--ink-muted)" }}
            >
              {user?.email}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-[var(--radius-sm)] p-1.5 transition-colors hover:bg-[var(--surface-subtle)]"
            style={{ color: "var(--ink-secondary)" }}
          >
            <LogOut className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen lg:grid"
      style={{
        backgroundColor: "var(--canvas)",
        gridTemplateColumns: "var(--sidebar-width) minmax(0, 1fr)",
      }}
    >
      <aside
        className="hidden lg:sticky lg:top-0 lg:block lg:h-screen"
        style={{
          backgroundColor: "var(--surface)",
          borderRight: "1px solid var(--line)",
        }}
      >
        {navContent}
      </aside>

      <header
        className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 lg:hidden"
        style={{
          backgroundColor: "var(--surface)",
          borderBottom: "1px solid var(--line)",
        }}
      >
        <div className="flex items-center gap-2">
          <span className="brand-mark">LW</span>
          <span
            className="text-sm font-semibold"
            style={{ fontFamily: "var(--font-display)", color: "var(--ink)" }}
          >
            AI Lead Workflow
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-[var(--radius-sm)] p-1.5"
          style={{
            border: "1px solid var(--line)",
            color: "var(--ink)",
          }}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? (
            <X className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Menu className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="w-64 shadow-lg"
            style={{ backgroundColor: "var(--surface)" }}
          >
            {navContent}
          </div>
          <button
            type="button"
            className="flex-1"
            style={{ backgroundColor: "var(--backdrop)" }}
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
        </div>
      )}

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto" style={{ maxWidth: "var(--container-max)" }}>
          <div
            className="mb-6 flex flex-col gap-3 pb-5 sm:flex-row sm:items-end sm:justify-between"
            style={{ borderBottom: "1px solid var(--line)" }}
          >
            <div>
              <h1 className="text-2xl">{title}</h1>
              {subtitle && (
                <p
                  className="mt-1 max-w-2xl text-sm"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {subtitle}
                </p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap items-center gap-2">{actions}</div>
            )}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
