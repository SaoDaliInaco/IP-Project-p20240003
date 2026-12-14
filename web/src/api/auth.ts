import { request, jsonBody } from './http'
import type { User } from '../types'

export interface LoginResponse {
  accessToken: string
  user: User
}

export const authApi = {
  login: (email: string, password: string) =>
    request<LoginResponse>('/auth/login', { method: 'POST', ...jsonBody({ email, password }) }),
  // The server hashes the password (Argon2) and always makes a CUSTOMER
  register: (input: { email: string; password: string; fullName: string }) =>
    request<User>('/auth/register', { method: 'POST', ...jsonBody(input) }),
  me: () => request<User>('/auth/me'),
}
