import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_CLE } from './config.js';
export const supabase = createClient(SUPABASE_URL, SUPABASE_CLE, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
});
