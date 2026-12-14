// The one place that talks to the NestJS API: base URL, JSON, the token and errors.
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000'

// The session store sets these, so http.ts does not import the store (no import cycle,
// easy to test). This is the ONLY place in the app that adds the Authorization header.
let token: string | null = null
let onUnauthorized: () => void = () => {}

export function setAuthToken(value: string | null) {
  token = value
}
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

// NestJS errors look like { statusCode, message: string | string[], error }
async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: unknown }
    if (Array.isArray(body.message)) return body.message.join(' ')
    if (typeof body.message === 'string') return body.message
  } catch {
    /* not JSON */
  }
  return `Request failed (${res.status}).`
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE + path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    })
  } catch {
    // fetch only rejects when there is no answer at all
    throw new ApiError(
      0,
      'Cannot reach the server. Is the API running (npm run start:dev in api/)?',
    )
  }
  // A 401 on a request that carried a token: the token expired or was refused, so log out
  if (res.status === 401 && token) onUnauthorized()
  if (res.status === 429) throw new ApiError(429, 'Too many attempts. Wait a minute and try again.')
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res))
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export const jsonBody = (data: unknown): RequestInit => ({ body: JSON.stringify(data) })
