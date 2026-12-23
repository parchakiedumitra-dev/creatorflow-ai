import { useState } from 'react';

export default function App() {
  const envApiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<'short' | 'long'>('short');
  const [language, setLanguage] = useState('Hindi');
  const [tone, setTone] = useState('Energetic & Viral');
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const cleanMarkdown = (text: string) => {
    return text
      .replace(/\*\*/g, '')
      .replace(/^###\s*/gm, '')
      .replace(/^##\s*/gm, '')
      .replace(/^#\s*/gm, '')
      .replace(/^\*\s+/gm, '• ')
      .trim();
  };

  const generatePackage = async () => {
    const activeKey = (apiKey.trim() || envApiKey).trim();

    if (!topic.trim()) {
      setError('कृपया वीडियो का टॉपिक लिखें।');
      return;
    }
    if (!activeKey) {
      setError('कृपया अपनी Gemini API Key डालें (या Vercel Settings में VITE_GEMINI_API_KEY सेट करें)।');
      return;
    }

    setError('');
    setLoading(true);
    setResult('');

    const prompt = `You are a top YouTube & Instagram Reels scriptwriter, thumbnail designer, and SEO expert.
The current year is 2026. Always use 2026 (never 2024 or 2025) if referencing a year.

Create a complete video content package for the following:
- Topic: ${topic}
- Format: ${format === 'short' ? 'Instagram Reel / YouTube Short (Under 60 seconds)' : 'YouTube Long-form Video (8-10 minutes)'}
- Language: ${language}
- Tone: ${tone}

Provide the output cleanly with these exact headings (do not use ### or ** markdown symbols):
1. 3 VIRAL HOOKS (First 3-5 seconds)
2. FULL SCRIPT (With timestamps/visual cues and strong Call-to-Action)
3. 5 HIGH-CTR TITLES
4. 3 VIRAL THUMBNAIL IDEAS & AI IMAGE PROMPTS (For each idea, give a short thumbnail text overlay + a detailed English AI image generation prompt for Midjourney/Imagen/Ideogram)
5. SEO DESCRIPTION (With keywords)
6. 15 HASHTAGS & TAGS`;

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${activeKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || 'API से जवाब नहीं मिला।');
      }

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || 'कोई आउटपुट नहीं मिला।';
      setResult(cleanMarkdown(rawText));
    } catch (err: any) {
      setError(err.message || 'कुछ गड़बड़ हो गई। कृपया दोबारा कोशिश करें।');
    } finally {
      setLoading(false);
    }
  };

  const copyResult = () => {
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <span className="inline-block bg-indigo-500/20 text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full mb-3 border border-indigo-500/30">
            AI SaaS for Creators
          </span>
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            CreatorFlow AI
          </h1>
          <p className="text-slate-400 mt-2 text-sm md:text-base">
            10 सेकंड में वायरल YouTube / Reels स्क्रिप्ट, थंबनेल आइडिया, टाइटल और SEO पैकेज बनाएँ।
          </p>
