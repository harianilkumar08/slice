import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;
export const hasSupabase = !!supabase;

let authed: Promise<string | null> | null = null;

/** Anonymous auth: gives every device a real auth.uid() for RLS without a sign-up form. */
export function ensureAuth(): Promise<string | null> {
  if (!supabase) return Promise.resolve(null);
  if (!authed) {
    authed = (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session.user.id;
      const { data: signed, error } = await supabase.auth.signInAnonymously();
      if (error) {
        console.warn("Supabase anonymous sign-in failed (enable it under Auth → Providers):", error.message);
        return null;
      }
      return signed.user?.id ?? null;
    })();
  }
  return authed;
}
