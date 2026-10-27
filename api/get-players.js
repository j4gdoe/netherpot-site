import { Redis } from '@upstash/redis'

const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN,
})

export default async function handler(request, response) {
  try {
    const players = await redis.get('leaderboard_players') || [];
    return response.status(200).json({ success: true, players });
  } catch (error) {
    return response.status(500).json({ success: false, error: error.message });
  }
}
