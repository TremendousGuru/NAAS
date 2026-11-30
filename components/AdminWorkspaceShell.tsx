"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity, Building2, CalendarDays, ChevronRight, FileCheck2,
  Home, Landmark, LogOut, MoreHorizontal, Network,
  Newspaper, ShieldCheck, Users, X,
} from "lucide-react";
import { signOut } from "@/app/auth/actions";

export type AdminNavAssignment = { role: string; orgId: string; orgName: string; orgType: string };
const roleLabel: Record<string, string> = { national_admin: "National", union_admin: "Union", zone_admin: "Zone", campus_admin: "Institution", church_admin: "Church" };
const roleScope: Record<string, string> = { national_admin: "national", union_admin: "union", zone_admin: "zone", campus_admin: "institution", church_admin: "institution" };
const canRegional = (roles: string[]) => roles.some(role => ["national_admin","union_admin","zone_admin"].includes(role));

export default function AdminWorkspaceShell({ assignments, children }: { assignments: AdminNavAssignment[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const roles = [...new Set(assignments.map(item => item.role))];
  const preferred = [...assignments].sort((a,b) => ["national_admin","union_admin","zone_admin","campus_admin","church_admin"].indexOf(a.role)-["national_admin","union_admin","zone_admin","campus_admin","church_admin"].indexOf(b.role))[0];
  const scope = preferred ? roleScope[preferred.role] : "";
  const query = preferred ? "?scope=" + scope + "&org=" + encodeURIComponent(preferred.orgId) : "";
  const overview = "/admin" + query;
  const memberDirectory = "/admin/members" + (preferred ? "?org=" + encodeURIComponent(preferred.orgId) : "");
  const organizations = "/admin/organizations" + (preferred ? "?scope=" + scope + "&org=" + encodeURIComponent(preferred.orgId) : "");
  const leadership = "/admin/leadership" + (preferred ? "?scope=" + scope + "&org=" + encodeURIComponent(preferred.orgId) : "");
  const structure = "/admin/structure" + (preferred ? "?org=" + encodeURIComponent(preferred.orgId) : "");
  const verification = "/admin/institution-verification";
  const onboarding = "/admin/onboarding";
  const news = "/admin/news";
  const events = "/app/events";
  const nav = [
    { label: "Overview", href: overview, icon: Home, show: true },
    { label: "Member directory", href: memberDirectory, icon: Users, show: canRegional(roles) },
    { label: "Organizations", href: organizations, icon: Building2, show: true },
    { label: "Leadership", href: leadership, icon: ShieldCheck, show: true },
    { label: "Institution verification", href: verification, icon: FileCheck2, show: canRegional(roles) },
    { label: "National structure", href: structure, icon: Network, show: canRegional(roles) },
    { label: "News & announcements", href: news, icon: Newspaper, show: true },
    { label: "Events", href: events, icon: CalendarDays, show: true },
    { label: "Administrator onboarding", href: onboarding, icon: Landmark, show: canRegional(roles) },
  ].filter(item => item.show);
  const active = (href: string) => pathname === href.split("?")[0] || (href !== overview && pathname.startsWith(href.split("?")[0] + "/"));
  const close = () => setMoreOpen(false);

  return (
    <div className="naas-admin-shell">
      <header className="naas-admin-mobile-header">
        <Link href={overview} className="naas-admin-mobile-brand"><Image src="/brand/naas-logo.png" alt="NAAS emblem" width={38} height={38} priority/><span>NAAS</span><small>ADMINISTRATION</small></Link>
        
      </header>
      <aside className="naas-admin-sidebar">
        <Link href={overview} className="naas-admin-brand"><Image src="/brand/naas-logo.png" alt="NAAS emblem" width={44} height={44} priority/><span>NAAS</span><small>ADMINISTRATION</small></Link>
        <div className="naas-admin-context"><span>ACTIVE AUTHORITY</span><b>{preferred ? roleLabel[preferred.role] : "Administrator"} workspace</b><small>{preferred?.orgName ?? "Verified assignments"}</small></div>
        <nav aria-label="Administration navigation">
          <span className="naas-admin-nav-label">WORKSPACE</span>
          {nav.map(({label,href,icon:Icon}) => <Link key={label} href={href} aria-current={active(href) ? "page" : undefined}><Icon size={18}/><span>{label}</span></Link>)}
          <span className="naas-admin-nav-label naas-admin-nav-label-spaced">YOUR ASSIGNMENTS</span>
          {assignments.map(item => <Link key={item.orgId} href={"/admin?scope=" + roleScope[item.role] + "&org=" + encodeURIComponent(item.orgId)}><Landmark size={17}/><span>{roleLabel[item.role]} · {item.orgName}</span></Link>)}
        </nav>
        <Link href="/app" className="naas-admin-member-link"><Activity size={17}/>Member workspace</Link>
        <form action={signOut} className="naas-admin-signout"><button type="submit"><LogOut size={17}/>Sign out</button></form>
      </aside>
      <div className="naas-admin-content">{children}</div>
      <nav className="naas-admin-bottom-nav" aria-label="Administration quick navigation">
        <Link href={overview} aria-current={pathname === "/admin" ? "page" : undefined}><Home size={20}/><span>Home</span></Link>
        {canRegional(roles) && <Link href={memberDirectory} aria-current={pathname.startsWith("/admin/members") ? "page" : undefined}><Users size={20}/><span>Members</span></Link>}
        <Link href={organizations} aria-current={pathname.startsWith("/admin/organizations") ? "page" : undefined}><Building2 size={20}/><span>Orgs</span></Link>
        {canRegional(roles) && <Link href={verification} aria-current={pathname.startsWith("/admin/institution-verification") ? "page" : undefined}><FileCheck2 size={20}/><span>Queue</span></Link>}
        {!canRegional(roles) && <Link href={leadership} aria-current={pathname.startsWith("/admin/leadership") ? "page" : undefined}><ShieldCheck size={20}/><span>Leaders</span></Link>}
        <button type="button" onClick={() => setMoreOpen(true)}><MoreHorizontal size={21}/><span>More</span></button>
      </nav>
      {moreOpen && <div className="naas-admin-overlay" onClick={close} role="presentation">
        <section className="naas-admin-more-sheet" role="dialog" aria-modal="true" aria-label="More administration destinations" onClick={event => event.stopPropagation()}>
          <div className="naas-admin-sheet-heading"><div><span>ADMINISTRATION</span><h2>More destinations</h2></div><button type="button" onClick={close} aria-label="Close menu"><X size={20}/></button></div>
          {nav.map(({label,href,icon:Icon}) => <Link key={label} href={href} onClick={close} aria-current={active(href) ? "page" : undefined}><Icon size={18}/><span>{label}</span><ChevronRight size={16}/></Link>)}
          <Link href="/app" onClick={close}><Activity size={18}/><span>Member workspace</span><ChevronRight size={16}/></Link>
          <form action={signOut}><button type="submit"><LogOut size={17}/>Sign out</button></form>
        </section>
      </div>}
    </div>
  );
}
