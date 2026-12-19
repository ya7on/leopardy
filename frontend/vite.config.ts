import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['SUPABASE_', 'VERCEL_ENV'])
  const url = env.SUPABASE_URL?.trim() || ''
  const key = env.SUPABASE_PUBLISHABLE_KEY?.trim() || ''

  if (url || key || env.VERCEL_ENV === 'production') {
    if (!url || !key.startsWith('sb_publishable_')) {
      throw new Error('Set SUPABASE_URL and a public sb_publishable_ key before building.')
    }
    new URL(url)
  }

  return {
    plugins: [vue()],
    define: {
      SUPABASE_URL: JSON.stringify(url),
      SUPABASE_PUBLISHABLE_KEY: JSON.stringify(key),
    },
  }
})
