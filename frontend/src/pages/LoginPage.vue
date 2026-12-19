<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{ signingIn: boolean }>()
const emit = defineEmits<{
  telegram: []
  password: [email: string, password: string]
}>()
const { t } = useI18n()

function submit(event: SubmitEvent) {
  const form = new FormData(event.currentTarget as HTMLFormElement)
  emit('password', String(form.get('email')).trim(), String(form.get('password')))
}
</script>

<template>
  <button id="login" :disabled="signingIn" @click="emit('telegram')">
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M21.8 4.5 18.5 20c-.2 1.1-.9 1.3-1.8.8l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1L18 6.5c.4-.4-.1-.6-.6-.3L5.9 13.5 1 12c-1-.3-1-1 .2-1.5l19-7.3c.9-.4 1.8.2 1.6 1.3Z"/>
    </svg>
    {{ t('auth.login') }}
  </button>
  <form method="post" @submit.prevent="submit">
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
</template>
