<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UserAccess from './UserAccess.vue'
import { useAuth } from './useAuth'

const { t } = useI18n()
const { state, userId, errorCode, loginWithTelegram, loginWithPassword, retry, logout } = useAuth()
const signingIn = computed(() => state.value === 'signingIn')

function submit(event: SubmitEvent) {
  const form = new FormData(event.currentTarget as HTMLFormElement)
  return loginWithPassword(String(form.get('email')).trim(), String(form.get('password')))
}

const message = computed(() => {
  if (errorCode.value) return t(`auth.errors.${errorCode.value}`)
  if (state.value === 'idle' || state.value === 'signedOut' || signingIn.value) return ''
  return t(`auth.${state.value}`)
})
</script>

<template>
  <h1>Leopardy</h1>
  <div class="badge">{{ t('badge') }}</div>
  <section aria-live="polite">
    <p id="status" :hidden="!message">{{ message }}</p>
    <button
      id="login"
      :hidden="state !== 'signedOut' && !signingIn"
      :disabled="signingIn"
      @click="loginWithTelegram"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M21.8 4.5 18.5 20c-.2 1.1-.9 1.3-1.8.8l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1L18 6.5c.4-.4-.1-.6-.6-.3L5.9 13.5 1 12c-1-.3-1-1 .2-1.5l19-7.3c.9-.4 1.8.2 1.6 1.3Z"/>
      </svg>
      {{ t('auth.login') }}
    </button>
    <form v-if="state === 'signedOut' || signingIn" method="post" @submit.prevent="submit">
      <div class="divider">{{ t('auth.or') }}</div>
      <label>
        {{ t('auth.email') }}
        <input name="email" type="email" autocomplete="username" required />
      </label>
      <label>
        {{ t('auth.password') }}
        <input name="password" type="password" autocomplete="current-password" required />
      </label>
      <button type="submit" :disabled="signingIn">
        {{ signingIn ? t('auth.signingIn') : t('auth.submit') }}
      </button>
    </form>
    <button id="retry" :hidden="errorCode !== 'sessionRestore'" @click="retry">
      {{ t('auth.retry') }}
    </button>
    <UserAccess v-if="state === 'signedIn' && userId" :key="userId" :user-id="userId" />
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
