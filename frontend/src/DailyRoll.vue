<script setup lang="ts">
import { FunctionsHttpError } from '@supabase/supabase-js'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Game } from './game'
import { getSupabase } from './supabase'

type Roll = { value: number; position: number }

const props = defineProps<{ game: Game; userId: string; lastRollAt: string | null | undefined }>()
const { t, d } = useI18n()
const queries = useQueryClient()

const availableAt = computed(() => {
  const start = Date.parse(props.game.startsAt)
  if (!props.lastRollAt) return start
  return Math.max(start, new Date(props.lastRollAt).setUTCHours(24, 0, 0, 0))
})

const waiting = ref(false)
watch(availableAt, (time, _, onCleanup) => {
  let timer: number
  function checkTime() {
    const delay = time - Date.now()
    waiting.value = delay > 0
    if (waiting.value) timer = window.setTimeout(checkTime, Math.min(delay, 86_400_000))
  }
  checkTime()
  onCleanup(() => window.clearTimeout(timer))
}, { immediate: true })

const { mutate, data: result, isPending, isError } = useMutation({
  mutationKey: ['daily-roll', props.userId, props.game.id],
  mutationFn: async () => {
    const client = getSupabase()
    if (!client) throw new Error('Supabase is not configured')
    const { data, error } = await client.functions.invoke<Roll>('daily-roll', {
      body: { gameId: props.game.id },
    })
    if (error) throw error
    if (!data || !Number.isInteger(data.value) || !Number.isInteger(data.position)) {
      throw new Error('Invalid daily-roll response')
    }
    return data
  },
  retry: false,
  networkMode: 'always',
  async onSettled(_, error) {
    // A roll in another tab or a lost response can leave both player queries stale.
    const keys = ['list-players', 'get-my-player']
    if (error instanceof FunctionsHttpError && [403, 404].includes(error.context.status)) {
      keys.push('get-game')
    }
    await Promise.all(keys.map(key => queries.invalidateQueries({
      queryKey: [key, props.userId, props.game.id],
    })))
  },
})

const disabled = computed(() =>
  isPending.value || props.lastRollAt === undefined || !!props.game.finishedAt || waiting.value
)
</script>

<template>
  <div class="daily-roll">
    <button :disabled="disabled" @click="!disabled && mutate()">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="currentColor" stroke-width="2" />
        <circle cx="7" cy="7" r="1.8" />
        <circle cx="12" cy="12" r="1.8" />
        <circle cx="17" cy="17" r="1.8" />
      </svg>
      {{ isPending ? t('roll.pending') : t('roll.action') }}
    </button>
    <p v-if="result" class="result">{{ t('roll.result', result) }}</p>
    <p v-if="game.finishedAt">{{ t('roll.finished') }}</p>
    <p v-else-if="waiting && lastRollAt">
      {{ t('roll.next', { time: d(availableAt, { dateStyle: 'medium', timeStyle: 'short' }) }) }}
    </p>
    <p v-else-if="waiting">{{ t('roll.upcoming') }}</p>
    <p v-else-if="isError">{{ t('roll.error') }}</p>
  </div>
</template>

<style scoped>
.daily-roll { margin: 20px 0 12px; }
button { width: 100%; color: #211732; background: #ffca58; box-shadow: 0 4px #b67926; }
button:hover:enabled { background: #ffda81; }
button:disabled { background: #ffca58; cursor: not-allowed; }
p { margin: 14px 0 0; font-size: 0.875rem; color: #dcd3ef; }
.result { color: #ffda81; font-size: 1rem; font-weight: 650; }
</style>
