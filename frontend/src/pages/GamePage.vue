<script setup lang="ts">
import { FunctionsHttpError } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import GameBoard from '../GameBoard.vue'
import GamePlayers from '../GamePlayers.vue'
import type { Game } from '../game'
import { getSupabase } from '../supabase'

const props = defineProps<{ gameId: string; userId: string }>()
const { t, d } = useI18n()

const { data: game, isPending, error, refetch } = useQuery({
  queryKey: ['get-game', props.userId, props.gameId],
  queryFn: async ({ signal }) => {
    const client = getSupabase()
    if (!client) throw new Error('Supabase is not configured')
    const { data, error } = await client.functions.invoke<{ game: Game }>('get-game', {
      body: { gameId: props.gameId },
      signal,
    })
    if (error) throw error
    if (data?.game?.id !== props.gameId.toLowerCase() || !data.game.boardId) {
      throw new Error('Invalid get-game response')
    }
    return data.game
  },
  retry: false,
  gcTime: 0,
})

function formatTime(value: string) {
  return d(new Date(value), { dateStyle: 'medium', timeStyle: 'short' })
}
</script>

<template>
  <p v-if="isPending">{{ t('game.loading') }}</p>
  <template v-else-if="error">
    <p v-if="error instanceof FunctionsHttpError && [400, 403, 404].includes(error.context.status)">
      {{ t('game.unavailable') }}
    </p>
    <p v-else>{{ t('game.error') }}</p>
    <button @click="refetch()">{{ t('access.retry') }}</button>
  </template>
  <template v-else-if="game">
    <h2>{{ game.name ?? t('games.unnamed') }}</h2>
    <time :datetime="game.startsAt">{{ t('games.start') }} · {{ formatTime(game.startsAt) }}</time>
    <time v-if="game.finishedAt" :datetime="game.finishedAt">
      {{ t('games.finish') }} · {{ formatTime(game.finishedAt) }}
    </time>
    <GameBoard :key="game.boardId" :user-id="userId" :board-id="game.boardId" />
    <GamePlayers :user-id="userId" :game-id="game.id" />
  </template>
  <RouterLink :to="{ name: 'games' }">{{ t('game.back') }}</RouterLink>
</template>

<style scoped>
h2 { margin: 16px 0 6px; color: #ffca58; overflow-wrap: anywhere; }
time { display: block; font-size: 0.875rem; color: #dcd3ef; }
a { display: inline-block; color: #ffca58; padding: 12px; }
</style>
