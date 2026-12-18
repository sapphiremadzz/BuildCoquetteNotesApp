import { cookies } from 'next/headers'
import { createPayloadRequest, getPayload, JWTAuthentication, logoutOperation, type Payload } from 'payload'
import config from '@payload-config'

const cookie = 'app-session'
const maxAge = 14_400
export const getNotebookPayload = () => getPayload({ config })

export function createAppAuth(collection: 'users') {
  async function current(payload: Payload) {
    const token = (await cookies()).get(cookie)?.value
    if (!token) return null
    // Resolve only the notebook token through Payload's native verifier. The
    // managed admin strategies are intentionally not consulted for app sessions.
    const headers = new Headers({ Authorization: `Bearer ${token}`, DisableAutologin: 'true' })
    const req = await createPayloadRequest({ payload, req: { headers } })
    const { user } = await JWTAuthentication({ headers, payload, req, isGraphQL: false })
    return user?.collection === collection ? user : null
  }
  return {
    current,
    async login(payload: Payload, username: string, password: string, secure: boolean) {
      const { user, token } = await payload.login({ collection, data: { username, password }, overrideAccess: false })
      if (!user || !token) throw new Error('Sign-in failed.')
      ;(await cookies()).set(cookie, token, { path: '/', httpOnly: true, secure, sameSite: secure ? 'none' : 'lax', partitioned: secure, maxAge })
      return user
    },
    async logout(payload: Payload, secure: boolean) {
      try {
        const user = await current(payload)
        if (user) await logoutOperation({ collection: payload.collections[collection], req: await createPayloadRequest({ payload, user }) })
      } finally {
        ;(await cookies()).set(cookie, '', { path: '/', httpOnly: true, secure, sameSite: secure ? 'none' : 'lax', partitioned: secure, maxAge: 0 })
      }
    },
  }
}

export const appAuth = createAppAuth('users')
