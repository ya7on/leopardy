<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import { getSupabase } from './supabase'

type Game = {
  id: string
  name: string | null
  startsAt: string
  finishedAt: string | null
}

const props = defineProps<{ userId: string }>()
const { t, d } = useI18n()

const { data: games, isPending, isError, refetch } = useQuery({
  queryKey: ['list-games', props.userId],
  queryFn: async ({ signal }) => {
    const client = getSupabase()
    if (!client) throw new Error('Supabase is not configured')
    const { data, error } = await client.functions.invoke<{ games: Game[] }>('list-games', { signal })
    if (error) throw error
    if (!Array.isArray(data?.games)) throw new Error('Invalid list-games response')
    return data.games
  },
  retry: false,
  gcTime: 0,
})

function formatTime(value: string) {
  return d(new Date(value), { dateStyle: 'medium', timeStyle: 'short' })
}
</script>

<template>
  <h2>{{ t('games.title') }}</h2>
  <p v-if="isPending">{{ t('games.loading') }}</p>
  <template v-else-if="isError">
    <p>{{ t('games.error') }}</p>
    <button @click="refetch()">{{ t('access.retry') }}</button>
  </template>
  <p v-else-if="!games?.length">{{ t('games.empty') }}</p>
  <ul v-else>
    <li v-for="game in games" :key="game.id">
      <RouterLink :to="{ name: 'game', params: { gameId: game.id } }">
        <strong>{{ game.name ?? t('games.unnamed') }}</strong>
        <time :datetime="game.startsAt">{{ t('games.start') }} · {{ formatTime(game.startsAt) }}</time>
        <time v-if="game.finishedAt" :datetime="game.finishedAt">
          {{ t('games.finish') }} · {{ formatTime(game.finishedAt) }}
        </time>
      </RouterLink>
    </li>
  </ul>
</template>

<style scoped>
h2 { margin: 24px 0 12px; text-align: left; font-size: 1.25rem; }
ul { list-style: none; margin: 0 0 12px; padding: 0; }
a {
  display: grid;
  text-decoration: none;
  gap: 6px;
  margin-top: 10px;
  padding: 16px;
  text-align: left;
  overflow-wrap: anywhere;
  background: #ffffff0d;
  border: 1px solid #ffffff30;
  border-radius: 16px;
}
a:hover { background: #ffffff18; border-color: #ffca58; }
strong { color: #ffca58; }
time { color: #dcd3ef; font-size: 0.875rem; }
</style>
