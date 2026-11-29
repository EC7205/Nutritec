// Cliente Supabase para navegador (sin Next.js)
const SUPABASE_URL = 'https://jvrvbdzenawptnbeuqjl.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PoHqMzbYVUWcRLC57rZTsQ_JXQow7SV';

if (typeof window !== 'undefined') {
  if (!window.supabase) {
    console.error('Supabase SDK no cargado. Incluye el script CDN antes de este archivo.');
  } else {
    window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }
}