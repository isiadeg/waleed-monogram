import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ytnsjgwkfsmukizlmull.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl0bnNqZ3drZnNtdWtpemxtdWxsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMzMDc2NTUsImV4cCI6MjA5ODg4MzY1NX0.gLdhLi6stFdwPEJPLRgIRrvkTRTjrsY2ZosSje5ZBsM';

const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  const { data, error } = await supabase.from('monograms').select('id', { count: 'exact' });
  if (error) {
    console.error(error);
  } else {
    console.log(`Current monograms in DB: ${data.length}`);
  }
}

await check();
