<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import { getSupabase } from './supabase'

type Board = { id: string; name: string }
type Tile = { id: string; position: number; kind: 'bonus' | 'penalty' | 'gift' }

const props = defineProps<{ userId: string; boardId: string }>()
const { t } = useI18n()

const { data, isPending, isError, refetch } = useQuery({
  queryKey: ['get-board', props.userId, props.boardId],
  queryFn: async ({ signal }) => {
    const client = getSupabase()
    if (!client) throw new Error('Supabase is not configured')
    const { data, error } = await client.functions.invoke<{ board: Board; tiles: Tile[] }>('get-board', {
      body: { boardId: props.boardId },
      signal,
    })
    if (error) throw error
    if (data?.board?.id !== props.boardId || !Array.isArray(data.tiles)) {
      throw new Error('Invalid get-board response')
    }
    return data
  },
  retry: false,
  gcTime: 0,
})
</script>

<template>
  <article>
    <h3>{{ t('game.board') }}</h3>
    <p v-if="isPending">{{ t('game.loadingBoard') }}</p>
    <template v-else-if="isError">
      <p>{{ t('game.boardError') }}</p>
      <button @click="refetch()">{{ t('access.retry') }}</button>
    </template>
    <template v-else-if="data">
      <p class="name">{{ data.board.name }}</p>
      <ol v-if="data.tiles.length">
        <li v-for="tile in data.tiles" :key="tile.id" :class="tile.kind">
          <strong>{{ tile.position }}</strong>
          {{ t(`game.tiles.${tile.kind}`) }}
        </li>
      </ol>
      <p v-else>{{ t('game.noTiles') }}</p>
    </template>
  </article>
</template>

<style scoped>
.name { margin: -6px 0 12px; color: #c8bfdd; text-align: left; overflow-wrap: anywhere; }
ol {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}
li { padding: 8px 0; font-size: 0.8125rem; border-radius: 10px; }
strong { display: block; font-size: 1.125rem; }
.bonus { background: #59e9bb1a; color: #8eefd0; }
.penalty { background: #ff77851a; color: #ff9eac; }
.gift { background: #ffca581a; color: #ffda81; }
@media (max-width: 480px) {
  ol { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
