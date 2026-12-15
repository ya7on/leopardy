import { cp } from 'node:fs/promises'
import { build } from 'esbuild'

const url = process.env.SUPABASE_URL?.trim() || ''
const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || ''

if (url || key || process.env.VERCEL_ENV === 'production') {
  if (!url || !key.startsWith('sb_publishable_')) {
    throw new Error('Set SUPABASE_URL and a public sb_publishable_ key before building.')
  }
  new URL(url)
}

await cp('public', 'dist', { recursive: true })
await build({
  entryPoints: ['src/auth.js'],
  bundle: true,
  minify: true,
  outfile: 'dist/auth.js',
  define: {
    SUPABASE_URL: JSON.stringify(url),
    SUPABASE_PUBLISHABLE_KEY: JSON.stringify(key),
  },
})
