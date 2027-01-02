import { routePartykitRequest } from 'partyserver'

export default {
  async fetch(request, env) {
    const response = await routePartykitRequest(request, env)
    return response ?? new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>
