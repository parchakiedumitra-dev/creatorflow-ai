import { useState } from 'react';

export default function App() {
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<'short' | 'long'>('short');
  const [language, setLanguage] = useState('Hindi');
  const [tone, setTone] = useState('Energetic & Viral');
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const generatePackage = async () => {
    if (!topic.trim()) {
      setError('कृपया वीडियो का टॉपिक लिखें।');
      return;
    }
    if (!apiKey.trim()) {
      setError('कृपया अपनी Gemini API Key डालें (या Vercel env से सेट करें)।');
      return;
    }

    setError('');
    setLoading(true);
    setResult('');

    const prompt = `You are a top YouTube & Instagram Reels scriptwriter and SEO expert.
Create a complete video content package for the following:
- Topic: ${topic}
- Format: ${format === 'short' ? 'Instagram Reel / YouTube Short (Under 60 seconds)' : 'YouTube Long-form Video (8-10 minutes)'}
- Language: ${language}
- Tone: ${tone}

Provide the output cleanly with these exact headings:
1. 3 VIRAL HOOKS (First 3-5 seconds)
2. FULL SCRIPT (With timestamps/visual cues and strong Call-to-Action)
3. 5 HIGH-CTR TITLES
4. SEO DESCRIPTION (With keywords)
5. 15 HASHTAGS & TAGS`;

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey.trim()}`,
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

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'कोई आउटपुट नहीं मिला।';
      setResult(text);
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
        <header className="text-center
