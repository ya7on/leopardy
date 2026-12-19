<script setup lang="ts">
import { useAuth } from './useAuth'

const { state, message, login, retry, logout } = useAuth()
</script>

<template>
  <h1>Leopardy</h1>
  <div class="badge">WIP</div>
  <section aria-live="polite">
    <p id="status" :hidden="!message">{{ message }}</p>
    <button id="login" :hidden="state !== 'signedOut'" @click="login">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M21.8 4.5 18.5 20c-.2 1.1-.9 1.3-1.8.8l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1L18 6.5c.4-.4-.1-.6-.6-.3L5.9 13.5 1 12c-1-.3-1-1 .2-1.5l19-7.3c.9-.4 1.8.2 1.6 1.3Z"/>
      </svg>
      Войти через Telegram
    </button>
    <button id="retry" :hidden="state !== 'sessionError'" @click="retry">
      Повторить проверку
    </button>
    <button
      id="logout"
      class="secondary"
      :hidden="state !== 'signedIn' && state !== 'sessionError'"
      @click="logout"
    >
      Выйти
    </button>
  </section>
</template>
