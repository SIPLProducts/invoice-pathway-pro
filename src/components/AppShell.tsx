import { workspaceHasEdits, workspaceBusy, workspacePageKey, preservesReceiptOnPlantChange, type WorkspaceChangeKind } from '@/lib/workspaceEdits';
import { screenDefinitions, screenLinkActive, screenNavigationAllowed, userManagementScreenKeys } from "@/lib/screenAccess";
import { matchPath, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  Camera,
  PackageCheck,
  Database,
  CheckSquare,
  FolderOpen,
  BarChart3,
  Settings,
  Bell,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Plug,
  Activity,
  Users,
  ClipboardList,
  BrainCircuit,
  ListTree,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import logo from "@/assets/rithwik-logo.png";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { WorkspaceSelectors } from '@/components/WorkspaceSelectors';
import { confirmAction } from '@/lib/alerts';
import { scopeKey, useUserScope } from '@/lib/userScope';
import { InstallPwaButton } from "@/components/InstallPwaButton";
import { FullscreenButton } from "@/components/FullscreenButton";
import { AppearanceToggle } from "@/components/AppearanceToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials, useAuth } from "@/lib/auth";
import { toast } from "sonner";

type NavChild = {
  to?: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  screen?: string;
  accessScreens?: readonly string[];
  prefixes?: string[];
  children?: NavChild[];
};
type NavItem = {
  to?: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  screen: string;
  accessScreens?: readonly string[];
  children?: NavChild[];
  prefixes?: string[];
};

const nav: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, screen: "dashboard" },
  {
    label: "DMR",
    icon: FileText,
    screen: "dmr",
    prefixes: ["/ocr", "/dmr"],
    children: [
      { to: "/ocr", label: "OCR Capture", icon: Camera, screen: "gate_entries" },
      { to: "/dmr/new", label: "Create DMR", icon: FileText, end: true, screen: "dmr_create" },
      { to: "/dmr/update", label: "Change DMR", icon: FileText, end: true, screen: "dmr_change" },
      { to: "/dmr/sap-gate-entries", label: "All DMR", icon: Database, end: true, screen: "dmr_all" },
    ],
  },
  {
    label: "GRN",
    icon: PackageCheck,
    screen: "grn",
    prefixes: ["/grn"],
    children: [
      { to: "/grn/new", label: "Create GRN", icon: PackageCheck, end: true, screen: "grn_create" },
      { to: "/grn/material-documents", label: "All Mat Doc", icon: Database, end: true, screen: "grn_material_documents" },
      { to: "/grn/po-list", label: "All Po List", icon: ListTree, end: true, screen: "grn_po_list" },
      { to: "/grn", label: "GRN", icon: PackageCheck, end: true, screen: "grn_list" },
    ],
  },
  {
    label: "Service Entry Sheet",
    icon: ClipboardList,
    screen: "grn",
    prefixes: ["/ses"],
    children: [{ to: "/ses/new", label: "Create SES", icon: ClipboardList, end: true, screen: "ses_create" }],
  },
  { to: "/dmr2grn", label: "DMR2GRN", icon: ListTree, end: true, screen: "dmr2grn" },
  { to: "/tracker", label: "SAP Tracker", icon: Database, screen: "sap_tracker" },
  { to: "/approvals", label: "Approvals", icon: CheckSquare, screen: "approvals" },
  { to: "/documents", label: "Documents", icon: FolderOpen, screen: "documents" },
  { to: "/reports", label: "Reports", icon: BarChart3, screen: "reports" },
  {
    label: "Admin Module",
    icon: ShieldCheck,
    screen: "sap_module",
    prefixes: ["/sap", "/admin"],
    children: [
      {
        label: "SAP Module",
        icon: Plug,
        screen: "sap_module",
        prefixes: ["/sap"],
        children: [
          { to: "/sap/monitor", label: "Sync Monitor", icon: Activity, screen: "sap_monitor" },
          { to: "/sap/settings", label: "API Settings", icon: Settings, screen: "sap_settings" },
        ],
      },
      { to: "/admin/users", label: "User Management", icon: Users, screen: "user_management", accessScreens: userManagementScreenKeys, end: true },
      { to: "/admin/llm-settings", label: "LLM Settings", icon: BrainCircuit, screen: "llm_settings", end: true },
    ],
  },
];

export function AppShell() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, selectedRole, can, signOut, loading } = useAuth();
  const workspace = useUserScope();
  const workspaceKey = scopeKey(workspace);
  const changedForm = useRef(false);
  const beforeScopeChange = async (kind: WorkspaceChangeKind) => {
    if (workspaceBusy() || document.querySelector('main [aria-busy="true"]')) { toast.error('Please wait for the current operation to finish.'); return false; }
    if (preservesReceiptOnPlantChange(location.pathname, kind)) return true;
    if ((changedForm.current || workspaceHasEdits()) && !await confirmAction('Change Plant or Role?', 'Unsaved entries on this screen will be discarded.', 'Change workspace', 'warning')) return false;
    changedForm.current = false;
    if (location.state) navigate(location.pathname + location.search, { replace: true, state: null });
    return true;
  };
  useEffect(() => { changedForm.current = false; }, [location.pathname, workspaceKey]);
  const inGroup = (n: NavItem | NavChild) => (n.prefixes ?? []).some((p) => location.pathname.startsWith(p));
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(nav.filter((n) => n.children).map((n) => [n.label, inGroup(n)])),
  );
  const filterChildren = (children: NavChild[], parentScreen: string): NavChild[] => children.flatMap((child) => {
    const screen = child.screen ?? parentScreen;
    if (child.children) {
      const nested = filterChildren(child.children, screen);
      return nested.length ? [{ ...child, children: nested }] : [];
    }
    return screenNavigationAllowed(can,screen,child.accessScreens) ? [child] : [];
  });
  const visibleNav = nav
    .map((n) => n.children ? { ...n, children: filterChildren(n.children, n.screen) } : n)
    .filter((n) =>
      n.children
        ? n.children.length > 0
        : screenNavigationAllowed(can,n.screen,n.accessScreens),
    );
  const flattenChildren = (children: NavChild[]): NavChild[] => children.flatMap((child) =>
    child.children ? flattenChildren(child.children) : [child],
  );
  const flatNav: { to?: string; end?: boolean; label: string }[] = visibleNav.flatMap<{ to?: string; end?: boolean; label: string }>((n) =>
    n.children ? flattenChildren(n.children) : [n],
  );
  useEffect(() => {
    if (loading || !workspace?.ready) return;
    const permittedDetail = screenDefinitions.some(screen => screen.route.includes(':') && matchPath(screen.route, location.pathname) && can(screen.key));
    const allowed = permittedDetail || flatNav.some(n => n.to && screenLinkActive(location.pathname, location.search, n.to, n.end));
    if (!allowed && flatNav[0]?.to) navigate(flatNav[0].to, { replace: true });
  }, [loading, workspaceKey, workspace?.ready, flatNav, location.pathname, location.search, navigate, can]);
  const current = flatNav.find((n) =>
    n.to ? screenLinkActive(location.pathname, location.search, n.to, n.end) : false,
  );

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out");
    navigate("/login", { replace: true });
  };

  const renderNavLink = (child: NavChild, nested = false) => (
    <NavLink
      key={child.to}
      to={child.to ?? "/"}
      end={child.end}
      onClick={() => setOpen(false)}
      className={({ isActive }) =>
        cn(
          "portal-nav flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
          nested && "py-1 text-[11px]",
          (child.to?.includes('?') ? screenLinkActive(location.pathname, location.search, child.to, child.end) : isActive)
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
        )
      }
    >
      <child.icon className="h-3.5 w-3.5 shrink-0" />
      {child.label}
    </NavLink>
  );

  return (
    <div className="portal-app-shell min-h-screen bg-background">
      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-foreground/40 backdrop-blur-sm lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-200",
          "lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border bg-white px-5">
          <img src={logo} alt="Rithwik" className="h-8 w-auto" />
          <Button variant="ghost" size="icon" className="lg:hidden text-foreground" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X className="h-5 w-5" />
          </Button>
        </div>
        <div className="flex items-center gap-2.5 border-b border-sidebar-border px-5 py-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-accent shadow-glow">
            <ShieldCheck className="h-4 w-4 text-primary-foreground" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-sm font-bold text-sidebar-accent-foreground">DMR & GRN Portal</div>
            <div className="text-[10px] uppercase tracking-wider text-sidebar-foreground/60">Enterprise · v2.4</div>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3 scrollbar-thin">
          <div className="px-2 py-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
            Workspace
          </div>
          {visibleNav.map((item) => {
            if (item.children) {
              const groupActive = inGroup(item);
              const isOpen = openGroups[item.label] || groupActive;
              return (
                <div key={item.label}>
                  <Button variant="ghost"
                    data-active={groupActive}
                    onClick={() => setOpenGroups((g) => ({ ...g, [item.label]: !isOpen }))}
                    className={cn(
                      "portal-nav group flex h-auto w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                      groupActive
                        ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                        : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 text-left">{item.label}</span>
                    <ChevronRight
                      className={cn("h-3.5 w-3.5 transition-transform", isOpen && "rotate-90")}
                    />
                  </Button>
                  {isOpen && (
                    <div className="ml-3 mt-0.5 space-y-0.5 border-l border-sidebar-border pl-2">
                      {item.children.map((child) => {
                        if (child.children?.length) {
                          const childActive = inGroup(child);
                          const childOpen = openGroups[child.label] || childActive;
                          return (
                            <div key={child.label}>
                              <Button
                                variant="ghost"
                                data-active={childActive}
                                onClick={() => setOpenGroups((groups) => ({ ...groups, [child.label]: !childOpen }))}
                                className="portal-nav flex h-auto w-full items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground"
                              >
                                <child.icon className="h-3.5 w-3.5 shrink-0" />
                                <span className="flex-1 text-left">{child.label}</span>
                                <ChevronRight className={cn("h-3 w-3 transition-transform", childOpen && "rotate-90")} />
                              </Button>
                              {childOpen && (
                                <div className="ml-4 mt-0.5 space-y-0.5 border-l border-sidebar-border pl-2">
                                  {child.children.map((nested) => renderNavLink(nested, true))}
                                </div>
                              )}
                            </div>
                          );
                        }
                        return renderNavLink(child);
                      })}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <NavLink
                key={item.to}
                to={item.to!}
                end={item.end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "portal-nav group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                      : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                  )
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <div className="rounded-lg bg-sidebar-accent/40 p-3">
            <div className="flex items-center gap-2 text-[11px] font-medium text-sidebar-foreground/80">
              <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
              SAP S/4HANA Connected
            </div>
            <div className="mt-1 text-[10px] text-sidebar-foreground/50">Last sync 12s ago • PRD-100</div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header
          className="portal-topbar sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-2 py-2 sm:flex-nowrap sm:gap-3 border-b bg-card/80 px-4 backdrop-blur-md lg:px-8"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>

          <div className="hidden items-center gap-1.5 text-sm text-muted-foreground md:flex">
            <span>Workspace</span>
            <span>/</span>
            <span className="font-medium text-foreground">{current?.label ?? "Dashboard"}</span>
          </div>

          <div className="ml-auto flex w-full min-w-0 items-center gap-2 sm:w-auto">
            <InstallPwaButton />
            <FullscreenButton />
            <AppearanceToggle />
            <WorkspaceSelectors beforeChange={beforeScopeChange} />

            <Button variant="ghost" size="icon" className="relative" aria-label="Notifications" title="Notifications">
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-destructive" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex h-auto items-center gap-2 rounded-md p-1.5 text-left font-normal" aria-label="Account menu">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-primary text-xs font-semibold text-primary-foreground">
                    {initials(profile?.name)}
                  </div>
                  <div className="hidden text-xs leading-tight md:block">
                    <div className="font-semibold">{profile?.name ?? "User"}</div>
                    <div className="text-muted-foreground">
                      {selectedRole?.name ?? "No role assigned"}
                    </div>
                  </div>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground md:block" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="leading-tight">
                  <div>{profile?.name ?? "User"}</div>
                  <div className="text-[11px] font-normal text-muted-foreground">{profile?.email}</div>
                  <div className="text-[11px] font-normal text-muted-foreground">
                    SAP ID: {profile?.sap_user_id ?? "—"}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main
          className={cn("py-4 lg:py-5 animate-fade-in", location.pathname === "/" ? "px-[4px]" : "px-3 lg:px-5")}
          style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
        >
          <div key={workspacePageKey(location.pathname, workspace)} onChangeCapture={() => { if (/\/(new|update|edit)(\/|$)|^\/ocr$/.test(location.pathname)) changedForm.current = true; }}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
