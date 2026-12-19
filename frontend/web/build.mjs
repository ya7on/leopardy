import { copyFileSync, writeFileSync } from 'node:fs'

const url = process.env.SUPABASE_URL?.trim() ?? ''
const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
if (url || key) {
  if (!url || !key.startsWith('sb_publishable_')) {
    throw new Error('Set SUPABASE_URL and a public SUPABASE_PUBLISHABLE_KEY')
  }
  new URL(url)
}

copyFileSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js', '../build/web/supabase.js')
writeFileSync('../build/web/config.js', `const authConfig = ${JSON.stringify({ url, key })}\n`)
