import React, { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Home,
  LayoutDashboard,
  GitBranch,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  ChevronDown,
  Globe,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { BrandMark } from "./StatusBadge";

interface SidebarCounts {
  totalLeads?: number;
  qualified?: number;
  pendingEmails?: number;
}

const TOP_LINKS = [
  { to: "/", label: "Overview" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/workflows", label: "Workflows" },
  { to: "/settings", label: "System" },
];

export function AdminLayout({
  title,
  subtitle,
  actions,
  counts,
  onQuickSearch,
  onRefresh,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  counts?: SidebarCounts;
  onQuickSearch?: (q: string) => void;
  onRefresh?: () => void;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [viewsOpen, setViewsOpen] = useState(true);
  const [tiersOpen, setTiersOpen] = useState(true);
  const [railQuery, setRailQuery] = useState("");

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const initials = (user?.name ?? user?.email ?? "DA")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const railContent = (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex items-center gap-2.5 px-4 pb-3 pt-4">
        <BrandMark />
        <Link
          to="/dashboard"
          className="truncate text-sm font-semibold"
          style={{ color: "var(--ink)" }}
          onClick={() => setMobileOpen(false)}
        >
          AI Lead Workflow
        </Link>
      </div>

      {/* Rail search pill */}
      <div className="px-3 pb-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5"
            strokeWidth={1.6}
            style={{ color: "var(--ink-muted)" }}
          />
          <input
            type="text"
            value={railQuery}
            onChange={(e) => {
              setRailQuery(e.target.value);
              onQuickSearch?.(e.target.value);
            }}
            placeholder="Search leads"
            aria-label="Quick search leads"
            className="field-pill w-full py-2 pl-8 pr-3 text-xs"
          />
        </div>
      </div>

      {/* Signature twin quick tiles from reference */}
      <div className="grid grid-cols-2 gap-2.5 px-3 pb-5">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="glass-tile flex flex-col items-center justify-center gap-1.5 py-3.5 text-xs font-medium"
          style={{ color: "var(--ink)" }}
        >
          <Home className="h-4 w-4" strokeWidth={1.6} />
          <span>Home</span>
        </Link>
        <NavLink
          to="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="glass-tile flex flex-col items-center justify-center gap-1.5 py-3.5 text-xs font-medium"
          style={({ isActive }) => ({
            backgroundColor: isActive ? "var(--surface-solid)" : "var(--surface-pill)",
            color: "var(--ink)",
          })}
        >
          <LayoutDashboard className="h-4 w-4" strokeWidth={1.6} />
          <span>Dashboard</span>
        </NavLink>
      </div>

      {/* Tree sections */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4" aria-label="Workspace">
        <div>
          <button
            type="button"
            onClick={() => setViewsOpen((v) => !v)}
            className="flex w-full items-center justify-between px-2 py-1 text-xs font-medium"
            style={{ color: "var(--ink-muted)" }}
          >
            <span>Views</span>
            <ChevronDown
              className="h-3.5 w-3.5 transition-transform"
              strokeWidth={1.5}
              style={{ transform: viewsOpen ? "rotate(0deg)" : "rotate(-90deg)" }}
            />
          </button>
          {viewsOpen && (
            <div className="mt-1 space-y-0.5 pl-1">
              <NavLink
                to="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex h-8 items-center justify-between rounded-full px-3 text-xs font-medium transition-colors"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? "var(--surface-solid)" : "transparent",
                  color: isActive ? "var(--ink)" : "var(--ink-secondary)",
                })}
              >
                <span>Insights</span>
                {counts?.totalLeads !== undefined && (
                  <span className="count-pill">{counts.totalLeads}</span>
                )}
              </NavLink>
              <NavLink
                to="/workflows"
                onClick={() => setMobileOpen(false)}
                className="flex h-8 items-center justify-between rounded-full px-3 text-xs font-medium transition-colors"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? "var(--surface-solid)" : "transparent",
                  color: isActive ? "var(--ink)" : "var(--ink-secondary)",
                })}
              >
                <span>Workflows</span>
              </NavLink>
              <NavLink
                to="/settings"
                onClick={() => setMobileOpen(false)}
                className="flex h-8 items-center justify-between rounded-full px-3 text-xs font-medium transition-colors"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? "var(--surface-solid)" : "transparent",
                  color: isActive ? "var(--ink)" : "var(--ink-secondary)",
                })}
              >
                <span>System</span>
              </NavLink>
            </div>
          )}
        </div>

        <div>
          <button
            type="button"
            onClick={() => setTiersOpen((v) => !v)}
            className="flex w-full items-center justify-between px-2 py-1 text-xs font-medium"
            style={{ color: "var(--ink-muted)" }}
          >
            <span>Metrics</span>
            <ChevronDown
              className="h-3.5 w-3.5 transition-transform"
              strokeWidth={1.5}
              style={{ transform: tiersOpen ? "rotate(0deg)" : "rotate(-90deg)" }}
            />
          </button>
          {tiersOpen && (
            <div className="mt-1 space-y-0.5 pl-1">
              <div
                className="flex h-8 items-center justify-between px-3 text-xs"
                style={{ color: "var(--ink-secondary)" }}
              >
                <span>Qualified leads</span>
                {counts?.qualified !== undefined && (
                  <span className="count-pill">{counts.qualified}</span>
                )}
              </div>
              <div
                className="flex h-8 items-center justify-between px-3 text-xs"
                style={{ color: "var(--ink-secondary)" }}
              >
                <span>Pending approval</span>
                {counts?.pendingEmails !== undefined && (
                  <span className="count-pill">{counts.pendingEmails}</span>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Bottom icon row + midnight pill CTA + user chip (echoing reference footer) */}
      <div className="space-y-3 p-3">
        <div className="flex items-center justify-between px-1">
          <Link to="/" className="icon-circle" title="Public landing page" aria-label="Public landing page">
            <Globe className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          <Link to="/workflows" className="icon-circle" title="Workflows" aria-label="Workflows">
            <GitBranch className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          <Link to="/settings" className="icon-circle" title="System" aria-label="System">
            <Settings className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="icon-circle"
              title="Refresh data"
              aria-label="Refresh data"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link to="/" className="btn-primary h-9 flex-1 px-3 text-xs whitespace-nowrap">
            Open lead form
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title={`Sign out (${user?.email ?? "admin"})`}
            aria-label="Sign out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
            style={{
              backgroundColor: "var(--surface-solid)",
              border: "1px solid var(--line)",
              color: "var(--ink)",
            }}
          >
            <span className="sr-only">Sign out</span>
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
          </button>
          <span
            title={user?.email}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
            style={{
              backgroundColor: "var(--accent)",
              color: "var(--ink-inverse)",
            }}
          >
            {initials}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="atmos-bg min-h-screen lg:grid"
      style={{ gridTemplateColumns: "var(--sidebar-width) minmax(0, 1fr)" }}
    >
      {/* Desktop frosted sidebar */}
      <aside className="glass-rail hidden lg:sticky lg:top-0 lg:block lg:h-screen">
        {railContent}
      </aside>

      {/* Mobile header */}
      <header
        className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 lg:hidden"
        style={{
          backgroundColor: "var(--surface-topbar)",
          backdropFilter: "blur(14px)",
          borderBottom: "1px solid var(--line-glass)",
        }}
      >
        <div className="flex items-center gap-2">
          <BrandMark />
          <span
            className="text-sm font-semibold"
            style={{ color: "var(--ink-on-sky)" }}
          >
            AI Lead Workflow
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="icon-circle"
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
          <div className="glass-rail w-64 shadow-xl">{railContent}</div>
          <button
            type="button"
            className="flex-1"
            style={{ backgroundColor: "var(--backdrop)" }}
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          />
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-col">
        {/* Top atmospheric menu bar (matching reference) */}
        <div className="hidden items-center justify-between px-8 pt-4 lg:flex">
          <div className="flex items-center gap-6 text-xs font-medium">
            {TOP_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === "/"}
                className="transition-colors"
                style={({ isActive }) => ({
                  color: isActive
                    ? "var(--ink-on-sky)"
                    : "var(--ink-on-sky-muted)",
                  fontWeight: isActive ? 600 : 400,
                })}
              >
                {link.label}
              </NavLink>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                className="btn-pill h-8 px-3 text-xs"
              >
                Refresh
                <RefreshCw className="h-3 w-3" strokeWidth={1.6} />
              </button>
            )}
            <span
              className="rounded-full px-3.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--ink-inverse)",
              }}
            >
              Demo data
            </span>
          </div>
        </div>

        {/* Workspace content */}
        <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8">
          <div className="mx-auto" style={{ maxWidth: "var(--container-max)" }}>
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1
                  className="text-2xl font-medium"
                  style={{ color: "var(--ink)" }}
                >
                  {title}
                </h1>
                {subtitle && (
                  <p
                    className="mt-0.5 text-xs"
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

        {/* Reference-inspired floating bottom pill dock */}
        <div
          className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center lg:pl-[var(--sidebar-width)]"
          aria-label="Quick view switcher"
        >
          <div className="floating-dock pointer-events-auto">
            <NavLink
              to="/"
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors"
              style={({ isActive }) => ({
                backgroundColor: isActive ? "var(--accent)" : "transparent",
                color: isActive ? "var(--ink-inverse)" : "var(--ink-secondary)",
              })}
              title="Public landing page"
              aria-label="Public landing page"
            >
              <Home className="h-4 w-4" strokeWidth={1.6} />
            </NavLink>
            <NavLink
              to="/dashboard"
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors"
              style={({ isActive }) => ({
                backgroundColor: isActive ? "var(--accent)" : "transparent",
                color: isActive ? "var(--ink-inverse)" : "var(--ink-secondary)",
              })}
              title="Dashboard"
              aria-label="Dashboard"
            >
              <LayoutDashboard className="h-4 w-4" strokeWidth={1.6} />
            </NavLink>
            <NavLink
              to="/workflows"
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors"
              style={({ isActive }) => ({
                backgroundColor: isActive ? "var(--accent)" : "transparent",
                color: isActive ? "var(--ink-inverse)" : "var(--ink-secondary)",
              })}
              title="Workflows"
              aria-label="Workflows"
            >
              <GitBranch className="h-4 w-4" strokeWidth={1.6} />
            </NavLink>
            <NavLink
              to="/settings"
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors"
              style={({ isActive }) => ({
                backgroundColor: isActive ? "var(--accent)" : "transparent",
                color: isActive ? "var(--ink-inverse)" : "var(--ink-secondary)",
              })}
              title="System"
              aria-label="System"
            >
              <Settings className="h-4 w-4" strokeWidth={1.6} />
            </NavLink>
          </div>
        </div>
      </div>
    </div>
  );
}
