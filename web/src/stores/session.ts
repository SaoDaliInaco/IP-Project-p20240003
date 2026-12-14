import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import { authApi } from '../api/auth'
import { setAuthToken, setUnauthorizedHandler } from '../api/http'
import type { User } from '../types'

// M3: the session is a JWT from POST /auth/login, kept in localStorage so a page reload
// does not log the user out. Trade-off (CSRF vs XSS): see docs/m3-explain.md.
// Only this store reads or writes the token; only api/http.ts sends it.
const TOKEN_KEY = 'petal-token'

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export const useSessionStore = defineStore('session', () => {
  const token = ref<string | null>(readToken())
  const user = ref<User | null>(null)
  setAuthToken(token.value)

  const isLoggedIn = computed(() => token.value !== null)
  const isAdmin = computed(() => user.value?.role === 'ADMIN')
  const isCustomer = computed(() => user.value?.role === 'CUSTOMER')

  function setToken(value: string | null) {
    token.value = value
    setAuthToken(value)
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* storage unavailable: the session just will not survive a reload */
    }
  }

  async function login(email: string, password: string) {
    const res = await authApi.login(email.trim().toLowerCase(), password)
    setToken(res.accessToken)
    user.value = res.user
  }

  // Register, then log straight in with the same password
  async function register(fullName: string, email: string, password: string) {
    await authApi.register({
      email: email.trim().toLowerCase(),
      password,
      fullName: fullName.trim(),
    })
    await login(email, password)
  }

  function logout() {
    setToken(null)
    user.value = null
  }

  // On page load: a token was saved, so ask the API whose it is.
  // An expired or edited token gets 401, and we log out.
  async function restore() {
    if (!token.value || user.value) return
    try {
      user.value = await authApi.me()
    } catch {
      logout()
    }
  }

  // Any 401 on a request that carried our token (for example after the 1-hour expiry)
  setUnauthorizedHandler(logout)

  return { token, user, isLoggedIn, isAdmin, isCustomer, login, register, logout, restore }
})
