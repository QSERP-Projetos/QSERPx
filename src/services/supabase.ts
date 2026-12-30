import { createClient } from '@supabase/supabase-js';

const legacyUrl = 'https://tcguggbxeuafwjhemqyb.supabase.co';
const legacyAnonKey = 'sb_publishable_JuDEXQp3Od3IfvhYZqQ9hw_6cPoeJEG';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || legacyUrl;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || legacyAnonKey;

// Criar cliente Supabase
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Helper para verificar autenticação
export const isAuthenticated = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return !!session;
};

// Helper para obter usuário atual
export const getCurrentUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

// Helper para fazer logout
export const signOut = async () => {
  await supabase.auth.signOut();
};
