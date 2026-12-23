import { useState, useEffect } from 'react';

interface Section {
  title: string;
  content: string;
}

const DAILY_LIMIT = 3;

export default function App() {
  const envApiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<'short' | 'long'>('short');
  const [language, setLanguage] = useState('Hindi');
  const [tone, setTone] = useState('Energetic & Viral');
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [sections, setSections] = useState<Section[]>([]);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [usageCount, setUsageCount] = useState(0);

  // आज की तारीख की की (key)
  const getTodayKey = () => {
    const today = new Date().toISOString().split('T')[0];
    return `creatorflow_usage_${today}`;
  };

  useEffect(() => {
    const saved = localStorage.getItem(getTodayKey());
    if (saved) {
      setUsageCount(parseInt(saved, 10) || 0);
    }
  }, []);

  const incrementUsage = () => {
    const next = usageCount + 1;
    setUsageCount(next);
    localStorage.setItem(getTodayKey(), String(next));
  };

  const cleanMarkdown = (text: string) => {
    return text
      .replace(/\*\*/g, '')
      .replace(/^###\s*/gm, '')
      .replace(/^##\s*/gm, '')
      .replace(/^#\s*/gm, '')
      .replace(/^\*\s+/gm, '• ')
      .trim();
  };

  const parseSections = (raw: string): Section[] => {
    const cleaned = cleanMarkdown(raw);
    const parts = cleaned.split(/(?=^[1-6]\.\s+)/gm).map((p) => p.trim()).filter(Boolean);

    if (parts.length <= 1) {
      return [{ title: 'आपका तैयार कंटेंट पैकेज', content: cleaned }];
    }

    return parts.map((part) => {
      const lines = part.split('\n');
      const title = lines[0].trim();
      const content = lines.slice(1).join('\n').trim();
      return { title, content };
    });
  };

  const generatePackage = async () => {
    if (usageCount >= DAILY_LIMIT) {
      setError(`आज की फ्री लिमिट (${DAILY_LIMIT}/${DAILY_LIMIT}) पूरी हो गई है। कल फिर से कोशिश करें या Pro प्लान का इंतज़ार करें!`);
      return;
    }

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
    setSections([]);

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
      const cleaned = cleanMarkdown(rawText);
      setResult(cleaned);
      setSections(parseSections(cleaned));
      incrementUsage();
    } catch (err: any) {
      setError(err.message || 'कुछ गड़बड़ हो गई। कृपया दोबारा कोशिश करें।');
    } finally {
      setLoading(false);
    }
  };

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadTxt = () => {
    const fileContent = `CreatorFlow AI - कंटेंट पैकेज\nटॉपिक: ${topic}\nफ़ॉर्मेट: ${format === 'short' ? 'Reels / Shorts' : 'YouTube Long Video'}\nभाषा: ${language}\n\n${result}`;
    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = topic.slice(0, 25).replace(/[^a-zA-Z0-9\u0900-\u097F_-]/g, '_') || 'script';
    a.download = `CreatorFlow_${safeName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <div className="flex justify-center items-center gap-2 mb-3 flex-wrap">
            <span className="inline-block bg-indigo-500/20 text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-500/30">
              AI SaaS for Creators
            </span>
            <span className="inline-block bg-slate-800 text-slate-300 text-xs font-medium px-3 py-1 rounded-full border border-slate-700">
              आज की फ्री लिमिट: {Math.max(0, DAILY_LIMIT - usageCount)}/{DAILY_LIMIT} बाकी
            </span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            CreatorFlow AI
          </h1>
          <p className="text-slate-400 mt-2 text-sm md:text-base">
            10 सेकंड में वायरल YouTube / Reels स्क्रिप्ट, थंबनेल आइडिया, टाइटल और SEO पैकेज बनाएँ।
          </p>
        </header>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
          {!envApiKey && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Gemini API Key (केवल आपके ब्राउज़र में रहती है)
              </label>
              <input
                type="password"
                placeholder="AIzaSy..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-200 mb-1">
              वीडियो का टॉपिक (Topic) *
            </label>
            <textarea
              rows={2}
              placeholder="उदाहरण: 2026 में AI से ऑनलाइन कमाई करने के 3 आसान तरीके"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">फ़ॉर्मेट</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as 'short' | 'long')}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              >
                <option value="short">Reels / YouTube Shorts (60s)</option>
                <option value="long">YouTube Long Video (8-10m)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">भाषा (Language)</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              >
                <option value="Hindi">हिंदी (Hindi)</option>
                <option value="Hinglish">हिंग्लिश (Hinglish)</option>
                <option value="English (US)">English (US / Global)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">टोन (Tone)</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              >
                <option value="Energetic & Viral">Energetic & Viral</option>
                <option value="Educational & Clear">Educational & Clear</option>
                <option value="Storytelling & Emotional">Storytelling & Emotional</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/40 text-red-300 text-sm p-3 rounded-lg">
              {error}
            </div>
          )}

          <button
            onClick={generatePackage}
            disabled={loading || usageCount >= DAILY_LIMIT}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-semibold py-3 rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
          >
            {loading
              ? 'स्क्रिप्ट और थंबनेल पैकेज बन रहा है...'
              : usageCount >= DAILY_LIMIT
              ? 'आज की फ्री लिमिट पूरी हो गई'
              : '✨ स्क्रिप्ट, थंबनेल और SEO पैकेज बनाएँ'}
          </button>
        </div>

        {sections.length > 0 && (
          <div className="mt-8 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <h2 className="text-lg font-semibold text-indigo-300">आपका तैयार कंटेंट पैकेज</h2>
              <div className="flex gap-2">
                <button
                  onClick={downloadTxt}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-3.5 py-2 rounded-lg transition cursor-pointer"
                >
                  ⬇️ .TXT डाउनलोड करें
                </button>
                <button
                  onClick={() => copyText(result, 'all')}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium px-3.5 py-2 rounded-lg border border-slate-700 cursor-pointer"
                >
                  {copiedId === 'all' ? '✅ सब कॉपी हो गया!' : '📋 सब कॉपी करें'}
                </button>
              </div>
            </div>

            {sections.map((section, idx) => (
              <div
                key={idx}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg hover:border-slate-700 transition"
              >
                <div className="flex justify-between items-start gap-3 mb-3">
                  <h3 className="text-base font-semibold text-cyan-300">{section.title}</h3>
                  <button
                    onClick={() => copyText(`${section.title}\n${section.content}`, `sec-${idx}`)}
                    className="shrink-0 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-1.5 rounded-lg border border-slate-700 cursor-pointer"
                  >
                    {copiedId === `sec-${idx}` ? '✅ कॉपी!' : '📋 कॉपी करें'}
                  </button>
                </div>
                <div className="whitespace-pre-wrap text-sm text-slate-200 leading-relaxed font-sans bg-slate-950 p-4 rounded-xl border border-slate-800/80">
                  {section.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
