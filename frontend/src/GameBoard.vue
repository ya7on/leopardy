<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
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

const tiles = computed(() => data.value?.tiles.filter(tile => tile.position > 0) ?? [])
const finish = computed(() => (tiles.value.at(-1)?.position ?? 0) + 1)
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
      <ol start="0">
        <li class="start">
          <strong>0</strong>
          {{ t('games.start') }}
        </li>
        <li v-for="tile in tiles" :key="tile.id" :value="tile.position" :class="tile.kind">
          <strong>{{ tile.position }}</strong>
          {{ t(`game.tiles.${tile.kind}`) }}
        </li>
        <li class="finish" :value="finish">
          <strong>{{ finish }}</strong>
          {{ t('games.finish') }}
        </li>
      </ol>
    </template>
  </article>
</template>

<style scoped>
.name { margin: -6px 0 12px; color: #c8bfdd; text-align: left; overflow-wrap: anywhere; }
ol {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}
li { padding: 8px 0; font-size: 0.8125rem; border-radius: 10px; }
strong { display: block; font-size: 1.125rem; }
.start, .finish { font-weight: 700; color: #211732; }
.start { background: #c4b5fd; }
.finish {
  padding-right: 10px;
  background: #ffda81;
  background-image: repeating-conic-gradient(#211732 0 25%, transparent 0 50%);
  background-position: right top;
  background-size: 10px 10px;
  background-repeat: repeat-y;
}
.bonus { background: #59e9bb1a; color: #8eefd0; }
.penalty { background: #ff77851a; color: #ff9eac; }
.gift { background: #ffca581a; color: #ffda81; }
@media (max-width: 480px) {
  ol { grid-template-columns: repeat(3, minmax(4.5rem, 1fr)); }
}
@media (max-width: 310px) {
  ol { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
