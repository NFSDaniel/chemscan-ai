import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in environment');
  process.exit(2);
}

const supabase = createClient(url, key);

async function main(){
  const { data, error } = await supabase
    .from('ingredients')
    .select('sdf_3d_data')
    .eq('name', 'Methylparaben')
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('Supabase error:', error);
    process.exit(3);
  }

  const sdf = data?.sdf_3d_data;
  if (!sdf) {
    console.error('No sdf_3d_data found for Methylparaben');
    process.exit(4);
  }

  const lines = sdf.split(/\r?\n/).slice(0,5);
  console.log(lines.join('\n'));
}

main();

