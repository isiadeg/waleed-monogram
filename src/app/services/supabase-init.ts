import { createClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

const isSupabaseConfigured = environment.supabase && 
  environment.supabase.url && 
  environment.supabase.url !== 'YOUR_SUPABASE_URL';

let clientInstance: any = null;

if (isSupabaseConfigured) {
  try {
    clientInstance = createClient(environment.supabase.url, environment.supabase.anonKey);
  } catch (error) {
    console.error('Failed to initialize Supabase SDK:', error);
  }
}

export const sbClient = clientInstance;
