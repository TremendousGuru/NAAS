"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell, BookOpen, CalendarDays, Church, Compass, Home, LogOut,
  MessageCircle, MoreHorizontal, Newspaper, Plus, Settings, ShieldCheck, UserCircle, Users, X,
} from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/client";

const primary = [
  { label: "Home", href: "/app/community", icon: Home },
  { label: "Explore", href: "/app/directory", icon: Compass },
  { label: "Updates", href: "/app/notifications", icon: Bell },
] as const;

const destinations = [
  { label: "My membership", href: "/app/membership", icon: UserCircle },
  { label: "Community chat", href: "/app/chat", icon: MessageCircle },
  { label: "Campus fellowships", href: "/app/directory?type=campus", icon: Users },
  { label: "Church directory", href: "/app/directory?type=church", icon: Church },
  { label: "News & announcements", href: "/app/news", icon: Newspaper },
  { label: "Events", href: "/app/events", icon: CalendarDays },
  { label: "Bible & lesson study", href: "/app/resources", icon: BookOpen },
  { label: "Settings", href: "/app/settings", icon: Settings },
] as const;

function isActive(pathname: string, href: string, exact = false) {
  const target = href.split("?")[0];
  return exact ? pathname === target : pathname === target || pathname.startsWith(target + "/");
}

export default function PortalNavigation() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [hasAdminWorkspace, setHasAdminWorkspace] = useState(false);
  const close = () => setMoreOpen(false);

  useEffect(() => {
    let active = true;
    const loadAdminAccess = async () => {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data, error } = await supabase.from("org_memberships")
          .select("id").eq("user_id", user.id).eq("status", "active")
          .in("role", ["national_admin", "union_admin", "zone_admin", "campus_admin", "church_admin"]).limit(1);
        if (active && !error && (data ?? []).length > 0) setHasAdminWorkspace(true);
      } catch {
        // Member navigation remains usable if the optional admin-switch lookup fails.
      }
    };
    void loadAdminAccess();
    return () => { active = false; };
  }, []);

  return (
    <>
      <div className="naas-member-mobile-header">
        <Link href="/app/community" aria-label="NAASCONNECT member home">
          <Image src="/brand/naasconnect-logo.png" alt="NAASCONNECT" width={150} height={46} priority />
        </Link>
        <span>MEMBER SPACE</span>
      </div>

      <aside className="naas-member-sidebar" aria-label="Member workspace">
        <Link href="/app/community" className="naas-member-brand">
          <Image src="/brand/naasconnect-logo.png" alt="NAASCONNECT Nigeria" width={165} height={50} priority />
        </Link>
        <div className="naas-nav-caption">WORKSPACE</div>
        <nav aria-label="Member navigation" className="naas-member-nav">
          {primary.map(({ label, href, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isActive(pathname, href) ? "page" : undefined}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="naas-nav-caption naas-nav-caption-spaced">YOUR ACCOUNT</div>
        <nav aria-label="Account navigation" className="naas-member-nav">
          {hasAdminWorkspace && <Link href="/admin"><ShieldCheck size={18} strokeWidth={1.8}/><span>Administration workspace</span></Link>}
          {destinations.map(({ label, href, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isActive(pathname, href) ? "page" : undefined}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
            </Link>
          ))}
        </nav>
        <form action={signOut} className="naas-member-signout">
          <button type="submit"><LogOut size={17} /><span>Sign out</span></button>
        </form>
      </aside>

      <nav className="naas-member-bottom-nav" aria-label="Member quick navigation">
        <Link href="/app/community" aria-current={pathname.startsWith("/app/community") ? "page" : undefined}><Home size={20}/><span>Home</span></Link>
        <Link href="/app/directory" aria-current={pathname.startsWith("/app/directory") ? "page" : undefined}><Compass size={20}/><span>Explore</span></Link>
        <Link href="/app/community#community-post-content" className="naas-member-create" aria-label="Create a community post"><Plus size={24}/></Link>
        <Link href="/app/notifications" aria-current={pathname === "/app/notifications" ? "page" : undefined}><Bell size={20}/><span>Updates</span></Link>
        <button type="button" onClick={() => setMoreOpen(true)} aria-expanded={moreOpen}><MoreHorizontal size={21}/><span>More</span></button>
      </nav>

      {moreOpen && (
        <div className="naas-mobile-overlay" role="presentation" onClick={close}>
          <section className="naas-mobile-sheet" role="dialog" aria-modal="true" aria-label="More member destinations" onClick={event => event.stopPropagation()}>
            <div className="naas-mobile-sheet-heading"><div><span>MEMBER WORKSPACE</span><h2>More destinations</h2></div><button type="button" onClick={close} aria-label="Close menu"><X size={20}/></button></div>
            <div className="naas-mobile-destination-grid">
              {hasAdminWorkspace && <Link href="/admin" onClick={close}><ShieldCheck size={19}/><span>Administration workspace</span></Link>}
              {destinations.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} onClick={close} aria-current={isActive(pathname, href) ? "page" : undefined}>
                  <Icon size={19}/><span>{label}</span>
                </Link>
              ))}
            </div>
            <form action={signOut}><button type="submit"><LogOut size={17}/>Sign out</button></form>
          </section>
        </div>
      )}
    </>
  );
}
