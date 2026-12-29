import React, { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  GitBranch,
  ScanEye,
  ShieldAlert,
  Settings,
  ExternalLink,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../lib/auth";

const NAV_ITEMS = [
  { to: "/dashboard", label: "CRM dashboard", icon: LayoutDashboard },
  { to: "/workflows", label: "Workflows", icon: GitBranch },
  { to: "/detections", label: "YOLO detection", icon: ScanEye },
  { to: "/safety-alerts", label: "Safety alerts", icon: ShieldAlert },
  { to: "/settings", label: "System & settings", icon: Settings },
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
      <div className="border-b border-[var(--border-hairline)] px-5 py-4">
        <Link to="/dashboard" className="block" onClick={() => setMobileOpen(false)}>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#161B22] text-xs font-semibold text-white">
              LS
            </span>
            <div className="min-w-0">
              <div className="truncate font-['Space_Grotesk'] text-sm font-semibold text-[var(--ink-primary)]">
                Lead & Safety Demo
              </div>
              <div className="text-xs text-[var(--ink-secondary)]">Operations console</div>
            </div>
          </div>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-[#EDF0F4] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:bg-[#F5F6F8] hover:text-[var(--ink-primary)]"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 border-t border-[var(--border-hairline)] p-4">
        <div className="rounded-md border border-[#FCD34D] bg-[#FEF3C7] px-3 py-2 text-xs leading-snug text-[#92400E]">
          <div className="font-medium">Demo mode active</div>
          <div className="mt-0.5 text-[#92400E]/90">
            Simulated email and mock AI provider. Not a production system.
          </div>
        </div>

        <Link
          to="/"
          className="flex items-center gap-2 px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open public landing page
        </Link>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-[var(--ink-primary)]">
              {user?.name ?? "Demo Admin"}
            </div>
            <div className="truncate text-xs text-[var(--ink-muted)]">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-md p-1.5 text-[var(--ink-secondary)] hover:bg-[#EDF0F4] hover:text-[var(--ink-primary)]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop rail */}
      <aside className="hidden border-r border-[var(--border-hairline)] bg-[var(--surface-panel)] lg:sticky lg:top-0 lg:block lg:h-screen">
        {navContent}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--surface-panel)] px-4 py-3 lg:hidden">
        <div className="font-['Space_Grotesk'] text-sm font-semibold text-[var(--ink-primary)]">
          Lead & Safety Demo
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-md border border-[var(--border-hairline)] p-1.5 text-[var(--ink-primary)]"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-64 bg-[var(--surface-panel)] shadow-lg">{navContent}</div>
          <button
            type="button"
            className="flex-1 bg-black/30"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
        </div>
      )}

      {/* Main workspace */}
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
        <div className="mx-auto max-w-7xl">
          <div className="mb-6 flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-[var(--ink-primary)]">{title}</h1>
              {subtitle && (
                <p className="mt-1 max-w-2xl text-sm text-[var(--ink-secondary)]">
                  {subtitle}
                </p>
              )}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
