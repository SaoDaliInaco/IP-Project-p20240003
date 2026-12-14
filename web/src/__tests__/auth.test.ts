import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useSessionStore } from '../stores/session'
import { request, setAuthToken } from '../api/http'

const user = {
  id: 2,
  email: 'customer@flower.test',
  fullName: 'Sokha Chan',
  role: 'CUSTOMER',
  createdAt: '',
}
type FetchMock = (
  url: string,
  init: { headers: Record<string, string>; body: string },
) => Promise<unknown>
const ok = (body: unknown, status = 200) => ({
  ok: true,
  status,
  json: () => Promise.resolve(body),
})

describe('session store and the token', () => {
  beforeEach(() => {
    localStorage.clear()
    setAuthToken(null)
    setActivePinia(createPinia())
  })
  afterEach(() => vi.unstubAllGlobals())

  it('login keeps the token in localStorage and the user in the store', async () => {
    const fetchMock = vi.fn<FetchMock>().mockResolvedValue(ok({ accessToken: 'abc.def.ghi', user }))
    vi.stubGlobal('fetch', fetchMock)
    const session = useSessionStore()
    await session.login('Customer@Flower.test', 'customer123')
    expect(localStorage.getItem('petal-token')).toBe('abc.def.ghi')
    expect(session.isLoggedIn).toBe(true)
    expect(session.isCustomer).toBe(true)
    expect(session.isAdmin).toBe(false)
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toMatch(/\/auth\/login$/)
    expect(JSON.parse(init.body)).toEqual({
      email: 'customer@flower.test',
      password: 'customer123',
    })
  })

  it('after login every request sends Authorization: Bearer <token>', async () => {
    const fetchMock = vi.fn<FetchMock>().mockResolvedValueOnce(ok({ accessToken: 'tok', user }))
    fetchMock.mockResolvedValueOnce(ok([]))
    vi.stubGlobal('fetch', fetchMock)
    await useSessionStore().login('customer@flower.test', 'customer123')
    await request('/orders/my-orders')
    expect(fetchMock.mock.calls[1]![1].headers.Authorization).toBe('Bearer tok')
  })

  it('logout forgets the token and the user; no header is sent afterwards', async () => {
    const fetchMock = vi.fn<FetchMock>().mockResolvedValueOnce(ok({ accessToken: 'tok', user }))
    fetchMock.mockResolvedValueOnce(ok([]))
    vi.stubGlobal('fetch', fetchMock)
    const session = useSessionStore()
    await session.login('customer@flower.test', 'customer123')
    session.logout()
    expect(localStorage.getItem('petal-token')).toBeNull()
    expect(session.user).toBeNull()
    await request('/products')
    expect(fetchMock.mock.calls[1]![1].headers.Authorization).toBeUndefined()
  })

  it('a wrong password shows the API message and stores nothing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: () => Promise.resolve({ statusCode: 401, message: 'Invalid email or password' }),
      }),
    )
    const session = useSessionStore()
    await expect(session.login('customer@flower.test', 'nope-nope')).rejects.toThrow(
      'Invalid email or password',
    )
    expect(localStorage.getItem('petal-token')).toBeNull()
  })

  it('any 401 on a request with our token logs the user out (expired token)', async () => {
    localStorage.setItem('petal-token', 'old')
    const session = useSessionStore()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401, json: () => Promise.resolve({}) }),
    )
    await expect(request('/orders/my-orders')).rejects.toThrow('Request failed (401).')
    expect(session.isLoggedIn).toBe(false)
    expect(localStorage.getItem('petal-token')).toBeNull()
  })

  it('validation errors from the API are joined into one message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: () =>
          Promise.resolve({ message: ['email must be an email', 'password is too short'] }),
      }),
    )
    await expect(request('/auth/register')).rejects.toThrow(
      'email must be an email password is too short',
    )
  })
})
