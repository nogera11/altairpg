import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface TeamMember {
  userId: string;
  email: string;
  role: "admin" | "cobrador";
  createdAt: string;
}

export const listTeamMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TeamMember[]> => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) {
      throw new Error("Solo los administradores pueden ver el equipo.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: usersData, error: usersErr }, { data: rolesData, error: rolesErr }] = await Promise.all([
      supabaseAdmin.auth.admin.listUsers({ perPage: 200 }),
      supabaseAdmin.from("user_roles").select("user_id, role"),
    ]);
    if (usersErr) throw new Error(usersErr.message);
    if (rolesErr) throw new Error(rolesErr.message);

    const roleMap = new Map<string, "admin" | "cobrador">();
    for (const r of rolesData ?? []) {
      roleMap.set(r.user_id, r.role);
    }

    return (usersData?.users ?? []).map((u) => ({
      userId: u.id,
      email: u.email ?? "Sin correo",
      role: roleMap.get(u.id) ?? "cobrador",
      createdAt: u.created_at,
    }));
  });

export const updateTeamMemberRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { targetUserId: string; newRole: "admin" | "cobrador" }) => {
    if (!data.targetUserId || (data.newRole !== "admin" && data.newRole !== "cobrador")) {
      throw new Error("Datos de rol inválidos.");
    }
    return data;
  })
  .handler(async ({ context, data }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) {
      throw new Error("Solo los administradores pueden cambiar roles.");
    }
    if (data.targetUserId === context.userId && data.newRole !== "admin") {
      throw new Error("No puedes quitarte tu propio rol de Administrador.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: delErr } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.targetUserId);
    if (delErr) throw new Error(delErr.message);

    const { error: insErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.targetUserId, role: data.newRole });
    if (insErr) throw new Error(insErr.message);

    return { ok: true };
  });