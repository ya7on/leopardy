import { createRouter, createWebHistory } from 'vue-router'
import GamePage from './pages/GamePage.vue'
import GamesPage from './pages/GamesPage.vue'
import LoginPage from './pages/LoginPage.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/login' },
    { path: '/login', name: 'login', component: LoginPage },
    { path: '/games', name: 'games', component: GamesPage },
    { path: '/games/:gameId', name: 'game', component: GamePage, props: true },
    { path: '/:pathMatch(.*)*', redirect: '/login' },
  ],
})
