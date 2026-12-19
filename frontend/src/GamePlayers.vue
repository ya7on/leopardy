<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import DailyRoll from './DailyRoll.vue'
import GameBoard from './GameBoard.vue'
import PlayerToken from './PlayerToken.vue'
import type { Game, Player } from './game'
import { getSupabase } from './supabase'

type PlayerPrivate = { gameId: string; playerId: string; lastRollAt: string | null }

const props = defineProps<{ userId: string; game: Game }>()
const { t, d } = useI18n()

const { data: players, isPending, isError, refetch } = useQuery({
  queryKey: ['list-players', props.userId, props.game.id],
  queryFn: async ({ signal }) => {
    const client = getSupabase()
    if (!client) throw new Error('Supabase is not configured')
    const { data, error } = await client.functions.invoke<{ players: Player[] }>('list-players', {
      body: { gameId: props.game.id },
      signal,
    })
    if (error) throw error
    if (!Array.isArray(data?.players)) throw new Error('Invalid list-players response')
    return data.players
  },
  retry: false,
  gcTime: 0,
})

const { data: mine, isPending: loadingMine, isError: mineFailed, refetch: reloadMine } = useQuery({
  queryKey: ['get-my-player', props.userId, props.game.id],
  queryFn: async ({ signal }) => {
    const client = getSupabase()
    if (!client) throw new Error('Supabase is not configured')
    const { data, error } = await client.functions.invoke<PlayerPrivate>('get-my-player', {
      body: { gameId: props.game.id },
      signal,
    })
    if (error) throw error
    if (data?.gameId !== props.game.id || !data.playerId) throw new Error('Invalid get-my-player response')
    return data
  },
  retry: false,
  gcTime: 0,
})
</script>

<template>
  <GameBoard
    :key="game.boardId"
    :user-id="userId"
    :board-id="game.boardId"
    :players="players ?? []"
    :my-player-id="mine?.playerId"
  />
  <article>
    <h3>{{ t('game.players') }}</h3>
    <p v-if="isPending">{{ t('game.loadingPlayers') }}</p>
    <template v-else-if="isError">
      <p>{{ t('game.playersError') }}</p>
      <button @click="refetch()">{{ t('access.retry') }}</button>
    </template>
    <p v-else-if="!players?.length">{{ t('game.noPlayers') }}</p>
    <table v-else>
      <thead>
        <tr>
          <th>{{ t('game.player') }}</th>
          <th>{{ t('game.position') }}</th>
          <th>{{ t('game.coins') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(player, index) in players" :key="player.id" :class="{ mine: player.id === mine?.playerId }">
          <th scope="row">
            <PlayerToken :number="index + 1" :mine="player.id === mine?.playerId" aria-hidden="true" />
            {{ player.id === mine?.playerId ? t('game.you') : t('game.playerNumber', { number: index + 1 }) }}
          </th>
          <td>{{ player.position }}</td>
          <td>{{ player.coins }}</td>
        </tr>
      </tbody>
    </table>
    <p v-if="loadingMine">{{ t('game.loadingMine') }}</p>
    <template v-else-if="mineFailed">
      <p>{{ t('game.mineError') }}</p>
      <button @click="reloadMine()">{{ t('access.retry') }}</button>
    </template>
    <p v-else-if="mine" class="roll">
      <template v-if="mine.lastRollAt">
        {{ t('game.lastRoll') }} ·
        <time :datetime="mine.lastRollAt">
          {{ d(new Date(mine.lastRollAt), { dateStyle: 'medium', timeStyle: 'short' }) }}
        </time>
      </template>
      <span v-else>{{ t('game.noRolls') }}</span>
    </p>
  </article>
  <DailyRoll
    :game="game"
    :user-id="userId"
    :last-roll-at="mineFailed ? undefined : mine?.lastRollAt"
  />
</template>

<style scoped>
table { width: 100%; border-collapse: collapse; text-align: right; font-variant-numeric: tabular-nums; }
th, td { padding: 8px 0; }
th:first-child { text-align: left; }
th .token { margin-right: 4px; }
thead { color: #c8bfdd; font-size: 0.875rem; }
tbody tr { border-top: 1px solid #ffffff20; }
.mine { color: #ffca58; }
.roll { text-align: left; color: #dcd3ef; margin: 12px 0 0; font-size: 0.875rem; }
</style>
