<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import GameList from '../GameList.vue'
import { getSupabase } from '../supabase'

type Me = {
  id: string
  roles: string[]
  permissions: string[]
}

const props = defineProps<{ userId: string }>()
const { t } = useI18n()

const { data: me, isPending, isError, refetch } = useQuery({
  queryKey: ['get-me', props.userId],
  queryFn: async ({ signal }) => {
    const client = getSupabase()
    if (!client) throw new Error('Supabase is not configured')
    const { data, error } = await client.functions.invoke<Me>('get-me', { signal })
    if (error) throw error
    if (data?.id !== props.userId) throw new Error('Unexpected user in get-me response')
    return data
  },
  retry: false,
  gcTime: 0,
})
</script>

<template>
  <p v-if="isPending">{{ t('access.loading') }}</p>
  <template v-else-if="isError">
    <p>{{ t('access.error') }}</p>
    <button @click="refetch()">{{ t('access.retry') }}</button>
  </template>
  <template v-else-if="me">
    <dl>
      <dt>{{ t('access.id') }}</dt>
      <dd>{{ me.id }}</dd>
      <dt>{{ t('access.roles') }}</dt>
      <dd>{{ me.roles.join(', ') || t('access.none') }}</dd>
      <dt>{{ t('access.permissions') }}</dt>
      <dd>{{ me.permissions.join(', ') || t('access.none') }}</dd>
    </dl>
    <GameList v-if="me.permissions.includes('game.play')" :user-id="me.id" />
  </template>
</template>

<style scoped>
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px;
  padding: 16px;
  text-align: left;
  border: 1px solid #ffffff30;
  border-radius: 16px;
  background: #14112866;
  font-size: 0.875rem;
}
dt { color: #c8bfdd; }
dd { margin: 0; text-align: right; overflow-wrap: anywhere; }
dt:first-child, dd:first-of-type { grid-column: 1 / -1; text-align: left; }
</style>
