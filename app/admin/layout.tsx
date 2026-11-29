import AdminWorkspaceShell, { type AdminNavAssignment } from "@/components/AdminWorkspaceShell";
import { createClient } from "@/lib/supabase/server";

type AssignmentRow = {
  org_id: string;
  role: string;
  org_units: { name: string; org_type: string } | { name: string; org_type: string }[] | null;
};

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let assignments: AdminNavAssignment[] = [];

  if (user) {
    const { data } = await supabase
      .from("org_memberships")
      .select("org_id,role,org_units(name,org_type)")
      .eq("user_id", user.id)
      .eq("status", "active");

    assignments = ((data ?? []) as unknown as AssignmentRow[])
      .filter(row => ["national_admin", "union_admin", "zone_admin", "campus_admin", "church_admin"].includes(row.role))
      .map(row => {
        const org = Array.isArray(row.org_units) ? row.org_units[0] : row.org_units;
        return {
          orgId: row.org_id,
          role: row.role,
          orgName: org?.name ?? "Assigned organization",
          orgType: org?.org_type ?? "organization",
        };
      });
  }

  return <AdminWorkspaceShell assignments={assignments}>{children}</AdminWorkspaceShell>;
}
