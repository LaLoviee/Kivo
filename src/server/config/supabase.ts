import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

/**
 * Supabase client menggunakan service_role key.
 * Hanya digunakan di server (Express) untuk mem-bypass RLS secara terkontrol
 * setelah middleware inviteAuth memvalidasi kepemilikan invite_code_id.
 */
export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
