<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{ number: number; mine: boolean }>()
const { t } = useI18n()
const colors = ['#72e2fc', '#ff99c0', '#70efb7', '#c5a1ff', '#ff9975']
</script>

<template>
  <span
    class="token"
    role="img"
    :title="mine ? t('game.you') : t('game.playerNumber', { number })"
    :style="{ backgroundColor: mine ? '#ffca58' : colors[(number - 1) % colors.length] }"
  >{{ number }}</span>
</template>

<style scoped>
.token {
  display: inline-grid;
  place-items: center;
  vertical-align: middle;
  min-width: 1.75rem;
  height: 1.75rem;
  box-sizing: border-box;
  padding: 0 4px;
  border: 2px solid #211732;
  border-radius: 999px;
  background-image: linear-gradient(#ffffff52, transparent 60%);
  box-shadow: inset 0 0 0 2px #fff8, inset 0 -4px #21173233, 0 2px #211732;
  color: #211732;
  font-size: 0.875rem;
  font-weight: 850;
  line-height: 1;
}
</style>
