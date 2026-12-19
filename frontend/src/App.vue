<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from './useAuth'

const { t } = useI18n()
const { state, userId, errorCode, loginWithTelegram, loginWithPassword, retry, logout } = useAuth()
const signingIn = computed(() => state.value === 'signingIn')

const route = useRoute()
const router = useRouter()

watch([state, () => route.name], ([status, name]) => {
  if (status === 'signedOut' && name !== 'login') router.replace({ name: 'login' })
  if (status === 'signedIn' && name === 'login') router.replace({ name: 'games' })
})

const message = computed(() => {
  if (errorCode.value) return t(`auth.errors.${errorCode.value}`)
  if (state.value === 'idle' || state.value === 'signedOut' || signingIn.value) return ''
  return t(`auth.${state.value}`)
})
</script>

<template>
  <h1>Leopardy</h1>
  <div class="badge">{{ t('badge') }}</div>
  <section aria-live="polite" :class="{ 'game-page': route.name === 'game' }">
    <p id="status" :hidden="!message">{{ message }}</p>
    <RouterView
      v-if="route.name === 'login' && (state === 'signedOut' || signingIn)"
      :signing-in="signingIn"
      @telegram="loginWithTelegram"
      @password="loginWithPassword"
    />
    <RouterView
      v-else-if="state === 'signedIn' && userId && route.name !== 'login'"
      :key="`${userId}:${route.path}`"
      :user-id="userId"
    />
    <button id="retry" :hidden="errorCode !== 'sessionRestore'" @click="retry">
      {{ t('auth.retry') }}
    </button>
    <button
      id="logout"
      class="secondary"
      :hidden="state !== 'signedIn' && errorCode !== 'sessionRestore'"
      @click="logout"
    >
      {{ t('auth.logout') }}
    </button>
  </section>
</template>
