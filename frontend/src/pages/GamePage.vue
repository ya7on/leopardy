<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{ gameId: string }>()
const { t } = useI18n()
</script>

<template>
  <h2>{{ t('game.title') }}</h2>
  <p>{{ t('game.placeholder') }}</p>
  <p class="game-id">{{ t('game.id') }}<br />{{ gameId }}</p>
  <RouterLink :to="{ name: 'games' }">{{ t('game.back') }}</RouterLink>
</template>

<style scoped>
.game-id { font-size: 0.875rem; color: #c8bfdd; overflow-wrap: anywhere; }
a { display: inline-block; color: #ffca58; padding: 12px; }
</style>
