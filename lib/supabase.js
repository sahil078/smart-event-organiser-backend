const { createClient } = require('@supabase/supabase-js');

const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anon) throw new Error('Missing SUPABASE_URL / SUPABASE_ANON_KEY');

const supabase = createClient(url, anon);
const adminSupabase = createClient(url, service || anon, {
  auth: { autoRefreshToken: false, persistSession: false }
});

module.exports = { supabase, adminSupabase };