const MODELS = [
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
];

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server पर API Key सेट नहीं है।' });
  }

  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt खाली है।' });
    }

    let lastError = 'API से जवाब नहीं मिला।';

    for (const model of MODELS) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 8192,
              temperature: 0.7,
            },
          }),
        }
      );

      const data = await response.json();

      if (response.ok) {
        return res.status(200).json(data);
      }

      lastError = data.error?.message || lastError;

      // अगर लोड ज़्यादा हो या मॉडल अस्थायी रूप से अनुपलब्ध हो, तो अगला मॉडल आज़माएँ
      if (
        response.status === 429 ||
        response.status === 503 ||
        response.status === 500 ||
        response.status === 404
      ) {
        continue;
      }

      return res.status(response.status).json({ error: lastError });
    }

    return res.status(503).json({
      error: `अभी सर्वर पर ज़्यादा लोड है। कृपया थोड़ी देर बाद दोबारा कोशिश करें। (${lastError})`,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Server Error' });
  }
}
