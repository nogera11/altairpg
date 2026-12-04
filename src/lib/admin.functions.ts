import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { displayWorkerName, normalizeUsername, toAuthEmail, validarUsuario } from "@/lib/username";

export type AppRole = "admin" | "admin_ruta" | "cobrador";

export interface TeamMember {
  userId: string;
  username: string;
  email: string;
  role: AppRole;
  createdAt: string;
}

async function getCallerManagerRole(
  supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: AppRole }) => PromiseLike<{ data: boolean | null; error: unknown }> },
  userId: string,
): Promise<"admin" | "admin_ruta" | null> {
  const [{ data: isAdmin }, { data: isRouteAdmin }] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "admin_ruta" }),
  ]);
  if (isAdmin) return "admin";
  if (isRouteAdmin) return "admin_ruta";
  return null;
}

export const listTeamMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TeamMember[]> => {
    const callerRole = await getCallerManagerRole(context.supabase, context.userId);
    if (!callerRole) {
      throw new Error("Solo los administradores pueden ver el equipo.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: usersData, error: usersErr }, { data: rolesData, error: rolesErr }] = await Promise.all([
      supabaseAdmin.auth.admin.listUsers({ perPage: 200 }),
      supabaseAdmin.from("user_roles").select("user_id, role, created_by"),
    ]);
    if (usersErr) throw new Error(usersErr.message);
    if (rolesErr) throw new Error(rolesErr.message);

    const roleMap = new Map<string, { role: AppRole; createdBy: string | null }>();
    for (const r of rolesData ?? []) {
      roleMap.set(r.user_id, { role: r.role, createdBy: r.created_by });
    }

    return (usersData?.users ?? [])
      .filter((u) => {
        if (callerRole === "admin") return true;
        return roleMap.get(u.id)?.createdBy === context.userId;
      })
      .map((u) => ({
        userId: u.id,
        username: displayWorkerName(u.email ?? "sin-usuario"),
        email: u.email ?? "Sin correo",
        role: roleMap.get(u.id)?.role ?? "cobrador",
        createdAt: u.created_at,
      }));
  });

export const createWorkerAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { username: string; password: string; role: AppRole }) => {
    const cleanUser = normalizeUsername(data.username);
    const usuarioError = validarUsuario(data.username);
    if (usuarioError) {
      throw new Error(usuarioError);
    }
    if (!data.password || data.password.length < 6) {
      throw new Error("La contraseña debe tener al menos 6 caracteres.");
    }
    if (data.role !== "admin" && data.role !== "admin_ruta" && data.role !== "cobrador") {
      throw new Error("Rol inválido.");
    }
    return { username: cleanUser, password: data.password, role: data.role };
  })
  .handler(async ({ context, data }) => {
    const callerRole = await getCallerManagerRole(context.supabase, context.userId);
    if (!callerRole) {
      throw new Error("Solo los administradores pueden crear trabajadores.");
    }
    if (callerRole === "admin_ruta" && data.role !== "cobrador") {
      throw new Error("Un Administrador de ruta solo puede crear cobradores.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = toAuthEmail(data.username);
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
    });
    if (createErr || !created.user) {
      throw new Error(createErr?.message ?? "No se pudo crear el trabajador (¿usuario ya existe?).");
    }

    await supabaseAdmin.from("user_roles").delete().eq("user_id", created.user.id);
    const { error: insErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: created.user.id, role: data.role, created_by: context.userId });
    if (insErr) throw new Error(insErr.message);

    return { userId: created.user.id, username: data.username, role: data.role };
  });

export const updateWorkerAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      targetUserId: string;
      username?: string;
      password?: string;
      role: AppRole;
    }) => {
      if (!data.targetUserId) throw new Error("Trabajador inválido.");
      if (data.role !== "admin" && data.role !== "admin_ruta" && data.role !== "cobrador") {
        throw new Error("Rol inválido.");
      }
      if (data.password && data.password.length < 6) {
        throw new Error("La nueva contraseña debe tener al menos 6 caracteres.");
      }
      const cleanUsername = data.username?.trim();
      if (cleanUsername && !cleanUsername.includes("@")) {
        const usuarioError = validarUsuario(cleanUsername);
        if (usuarioError) throw new Error(usuarioError);
      }
      return data;
    },
  )
  .handler(async ({ context, data }) => {
    const callerRole = await getCallerManagerRole(context.supabase, context.userId);
    if (!callerRole) {
      throw new Error("Solo los administradores pueden editar trabajadores.");
    }
    if (data.targetUserId === context.userId && data.role !== "admin") {
      throw new Error("No puedes quitarte tu propio rol de Administrador.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existingRoleRow } = await supabaseAdmin
      .from("user_roles")
      .select("created_by")
      .eq("user_id", data.targetUserId)
      .maybeSingle();

    if (callerRole === "admin_ruta") {
      if (existingRoleRow?.created_by !== context.userId) {
        throw new Error("Solo puedes editar trabajadores creados por ti.");
      }
      if (data.role !== "cobrador") {
        throw new Error("Un Administrador de ruta solo puede gestionar cobradores.");
      }
    }

    const authUpdates: { email?: string; password?: string; email_confirm?: boolean } = {};
    if (data.username?.trim()) {
      authUpdates.email = toAuthEmail(data.username);
      authUpdates.email_confirm = true;
    }
    if (data.password) {
      authUpdates.password = data.password;
    }
    if (Object.keys(authUpdates).length > 0) {
      const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
        data.targetUserId,
        authUpdates,
      );
      if (updErr) throw new Error(updErr.message);
    }

    const { error: delErr } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.targetUserId);
    if (delErr) throw new Error(delErr.message);

    const { error: insErr } = await supabaseAdmin
      .from("user_roles")
      .insert({
        user_id: data.targetUserId,
        role: data.role,
        created_by: existingRoleRow?.created_by ?? null,
      });
    if (insErr) throw new Error(insErr.message);

    return { ok: true };
  });