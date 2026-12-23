import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { query } = req.body;
  const apiKey = process.env.PIXABAY_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'PIXABAY_API_KEY missing in Vercel Environment Variables' });
  }

  if (!query) {
    return res.status(400).json({ error: 'Search query is required' });
  }

  try {
    const url = `https://pixabay.com/api/videos/?key=${apiKey}&q=${encodeURIComponent(query)}&per_page=3&safesearch=true`;
    const response = await fetch(url);
    const data = await response.json();

    if (!data.hits || data.hits.length === 0) {
      return res.status(200).json({ videoUrl: null });
    }

    // सबसे अच्छी उपलब्ध HD/Medium क्लिप चुनें
    const firstHit = data.hits[0];
    const videoUrl =
      firstHit.videos?.medium?.url ||
      firstHit.videos?.large?.url ||
      firstHit.videos?.small?.url ||
      null;

    return res.status(200).json({ videoUrl });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch video from Pixabay' });
  }
}
