import {
  Activity, BellRing, Bug, Building2, ChartNoAxesCombined, ClipboardCheck, FolderOpen, History,
  LayoutDashboard, Layers3, ListChecks, Monitor, Settings, ShieldCheck, UserRoundCog, UsersRound, Wallet,
  type LucideIcon,
} from "lucide-react";

type NavigationItem = { label: string; icon: LucideIcon; segment: string; planned?: boolean };
type NavigationGroup = { label: string; items: readonly NavigationItem[] };
type Portal = {
  href: string;
  name: string;
  description: string;
  action: { label: string; segment: string };
  navigation: readonly NavigationGroup[];
};

export type PortalKey = "tester" | "company" | "team-leader" | "admin";
const overview = { label: "Overview", icon: LayoutDashboard, segment: "" };

export const portals: Record<PortalKey, Portal> = {
  tester: {
    href: "/tester",
    name: "Tester",
    description: "Find cycles that fit your devices, pick up an assignment, or follow up on a report.",
    action: { label: "Browse cycles", segment: "cycles" },
    navigation: [
      { label: "Testing", items: [
        overview,
        { label: "Available Cycles", segment: "cycles", icon: Layers3 },
        { label: "My Assignments", segment: "assignments", icon: ClipboardCheck },
        { label: "My Bug Reports", segment: "reports", icon: Bug },
      ] },
      { label: "Account", items: [
        { label: "Earnings", segment: "earnings", icon: Wallet, planned: true },
        { label: "My Devices", segment: "devices", icon: Monitor },
        { label: "Profile & Settings", segment: "settings", icon: Settings },
      ] },
    ],
  },
  company: {
    href: "/company",
    name: "Company",
    description: "See where testing stands for your release and which findings need attention.",
    action: { label: "View test cycles", segment: "cycles" },
    navigation: [
      { label: "Release testing", items: [
        overview,
        { label: "Projects", segment: "projects", icon: FolderOpen },
        { label: "Test Cycles", segment: "cycles", icon: Layers3 },
        { label: "Bug Reports", segment: "reports", icon: Bug },
        { label: "Results & Analytics", segment: "results", icon: ChartNoAxesCombined },
      ] },
      { label: "Organization", items: [
        { label: "Organization Settings", segment: "settings", icon: Settings },
      ] },
    ],
  },
  "team-leader": {
    href: "/team-leader",
    name: "Team Leader",
    description: "Check cycle coverage and review reports with their evidence in one place.",
    action: { label: "Open review queue", segment: "reviews" },
    navigation: [
      { label: "Cycle review", items: [
        overview,
        { label: "Assigned Cycles", segment: "cycles", icon: Layers3 },
        { label: "Review Queue", segment: "reviews", icon: ListChecks },
        { label: "Reviewed Reports", segment: "reports", icon: ClipboardCheck },
      ] },
      { label: "Team", items: [{ label: "Tester Activity", segment: "activity", icon: Activity, planned: true }] },
    ],
  },
  admin: {
    href: "/admin",
    name: "Admin",
    description: "Review pending cycles, see workspace assignments, and track operational changes.",
    action: { label: "Review cycle approvals", segment: "approvals" },
    navigation: [
      { label: "Operations", items: [
        overview,
        { label: "Cycle Approvals", segment: "approvals", icon: ShieldCheck },
        { label: "Platform Operations", segment: "operations", icon: BellRing, planned: true },
        { label: "Audit Logs", segment: "audit-logs", icon: History },
      ] },
      { label: "Access", items: [
        { label: "Organizations", segment: "organizations", icon: Building2 },
        { label: "Users", segment: "users", icon: UserRoundCog },
        { label: "Team Leaders", segment: "team-leaders", icon: UsersRound },
      ] },
    ],
  },
};

export function portalPath(portal: Portal, segment: string) {
  return segment ? portal.href + "/" + segment : portal.href;
}

