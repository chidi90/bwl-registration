// Browser Supabase client using public anon key for admin authentication
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Fail fast if public Supabase variables were forgotten in client/.env
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in client/.env"
  );
}

// Export ONE shared Supabase client for browser session management
export const supabase = createClient(supabaseUrl, supabaseAnonKey);