import type { SupabaseClient } from "@supabase/supabase-js";

let cachedOwnerId: string | null = null;

/** Devuelve el id del único usuario permitido (ALLOWED_USER_EMAIL) usando el cliente admin. */
export async function getOwnerUserId(admin: SupabaseClient): Promise<string | null> {
  if (cachedOwnerId) return cachedOwnerId;

  const email = process.env.ALLOWED_USER_EMAIL?.toLowerCase();
  if (!email) return null;

  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) {
      cachedOwnerId = user.id;
      return user.id;
    }
    if (data.users.length < 200) break;
  }
  return null;
}
