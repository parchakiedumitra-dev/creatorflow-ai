import { useState, useEffect, useRef } from 'react';

interface Section {
  title: string;
  content: string;
}

interface Scene {
  narration: string;
  visualQuery: string;
  imagePrompt: string;
  videoUrl: string | null;
}

interface Chapter {
  title: string;
  summary: string;
  script: string;
  loading: boolean;
}

const DAILY_LIMIT = 3;
const VALID_PRO_CODES = ['PRO2026', 'CREATORPRO', 'VIP2026'];

export default function App() {
  const [topic, setTopic] = useState('');
  const [format, setFormat] = useState<'short' | 'long' | '20min'>('20min');
  const [language, setLanguage] = useState('Hindi');
  const [tone, setTone] = useState('Energetic & Viral');
  const [loading, setLoading] = useState(false);
  const [videoLoading, setVideoLoading] = useState(false);
  const [result, setResult] = useState('');
  const [sections, setSections] = useState<Section[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [currentSceneIdx, setCurrentSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [usageCount, setUsageCount] = useState(0);

  // 20-Minute Chapter Builder States
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [outlineLoading, setOutlineLoading] = useState(false);

  // Custom Voice-over Audio States
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(null);
  const [customAudioName, setCustomAudioName] = useState<string>('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false);
  const sceneTimerRef = useRef<number | null>(null);

  // Pro Unlock States
  const [isPro, setIsPro] = useState(false);
  const [showProBox, setShowProBox] = useState(false);
  const [proCodeInput, setProCodeInput] = useState('');
  const [proMessage, setProMessage] = useState('');

  const getTodayKey = () => {
    const today = new Date().toISOString().split('T')[0];
    return `creatorflow_usage_${today}`;
  };

  useEffect(() => {
    const saved = localStorage.getItem(getTodayKey());
    if (saved) {
      setUsageCount(parseInt(saved, 10) || 0);
    }
    if (localStorage.getItem('creatorflow_is_pro') === 'true') {
      setIsPro(true);
    }
    return () => {
      window.speechSynthesis?.cancel();
      if (sceneTimerRef.current) clearInterval(sceneTimerRef.current);
      if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
    };
  }, []);

  const incrementUsage = () => {
    if (isPro) return;
    const next = usageCount + 1;
    setUsageCount(next);
    localStorage.setItem(getTodayKey(), String(next));
  };

  const handleUnlockPro = () => {
    const code = proCodeInput.trim().toUpperCase();
    if (VALID_PRO_CODES.includes(code)) {
      setIsPro(true);
      localStorage.setItem('creatorflow_is_pro', 'true');
      setProMessage('✅ बधाई हो! Pro प्लान अनलॉक हो गया—अब अनलिमिटेड जनरेशन करें।');
      setError('');
      setTimeout(() => setShowProBox(false), 1500);
    } else {
      setProMessage('❌ गलत Pro कोड। कृपया सही कोड डालें या एडमिन से संपर्क करें।');
    }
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
    if (!isPro && usageCount >= DAILY_LIMIT) {
      setError(`आज की फ्री लिमिट (${DAILY_LIMIT}/${DAILY_LIMIT}) पूरी हो गई है। अनलिमिटेड एक्सेस के लिए ऊपर "Unlock Pro" बटन दबाएँ!`);
      setShowProBox(true);
      return;
    }

    if (!topic.trim()) {
      setError('कृपया वीडियो का टॉपिक लिखें।');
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
- Format: ${format === 'short' ? 'Instagram Reel / YouTube Short (Under 60 seconds)' : format === 'long' ? 'YouTube Long-form Video (8-10 minutes)' : 'YouTube Deep-Dive Documentary (20+ minutes)'}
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
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'सर्वर से जवाब नहीं मिला।');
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

  // 20 मिनट की स्क्रिप्ट के लिए 4 चैप्टर की आउटलाइन बनाना
  const generate20MinOutline = async () => {
    if (!topic.trim()) {
      setError('20 मिनट की स्क्रिप्ट के लिए कृपया पहले ऊपर टॉपिक लिखें।');
      return;
    }

    setError('');
    setOutlineLoading(true);
    setChapters([]);

    const outlinePrompt = `You are a YouTube documentary script architect.
Break down the topic "${topic}" into EXACTLY 4 detailed chapters for a 20-minute YouTube video (each chapter will be ~5 minutes / ~700 words when written).
Language for titles/summaries: ${language}.
Tone: ${tone}.

Respond ONLY with a valid JSON array (no markdown fences, no extra text). Each object must have:
- "title": Chapter title (e.g. "अध्याय 1: ...", "Chapter 1: ...")
- "summary": 1-2 line description of what this 5-minute chapter covers.`;

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: outlinePrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'चैप्टर आउटलाइन बनाने में समस्या आई।');

      const rawText: string = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jsonMatch = rawText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) throw new Error('AI से सही चैप्टर डेटा नहीं मिला। कृपया दोबारा क्लिक करें।');

      const parsed: { title: string; summary: string }[] = JSON.parse(jsonMatch[0]);
      setChapters(parsed.map((ch) => ({ ...ch, script: '', loading: false })));
    } catch (err: any) {
      setError(err.message || 'आउटलाइन बनाने में कुछ गड़बड़ हो गई।');
    } finally {
      setOutlineLoading(false);
    }
  };

  // किसी एक चैप्टर (~5 मिनट / ~700 शब्द) की मज़ेदार स्टोरीटेलिंग स्क्रिप्ट बनाना
  const generateChapterScript = async (idx: number) => {
    const ch = chapters[idx];
    if (!ch) return;

    setChapters((prev) => prev.map((c, i) => (i === idx ? { ...c, loading: true } : c)));
    setError('');

    const scriptPrompt = `You are a viral Hindi/English YouTube documentary storyteller (in the style of top storytelling channels like Charchit Pathak Finance / Dhruv Rathee / Vox).
Write an ultra-engaging, cinematic spoken-word voiceover script for Chapter ${idx + 1} of 4 of a 20-minute video on "${topic}".
Chapter Title: ${ch.title}
Chapter Focus: ${ch.summary}
Language: ${language}
Tone: ${tone}
Target Length: Around 650 to 750 words (~5 minutes of speaking time).

STRICT STORYTELLING RULES:
1. ${idx === 0 ? 'Start with a dramatic, goosebump-inducing 3-line HOOK right in the middle of a tense moment or a shocking fact. Do NOT start with "Hello dosto" or "Aaj hum baat karenge".' : 'Open this chapter with a strong mini-hook or cliffhanger continuation from the previous chapter.'}
2. Write like a human storyteller talking directly to one viewer ("तुम" / "आप"), using short punchy sentences, rhetorical questions, and emotional contrast.
3. Add a curiosity loop / twist every 150 words (e.g., "लेकिन किस्मत ने यहाँ एक बड़ा झटका दिया...", "यहीं पर असली कहानी पलटी...") so viewers cannot click away.
4. Keep the language simple, vivid, and conversational—NO textbook/formal essay tone.
5. Do NOT use markdown symbols like ** or ###. Include brief [VISUAL: ...] cues in English where helpful.`;

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: scriptPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'चैप्टर स्क्रिप्ट नहीं बन सकी।');

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      setChapters((prev) =>
        prev.map((c, i) => (i === idx ? { ...c, script: cleanMarkdown(rawText), loading: false } : c))
      );
    } catch (err: any) {
      setError(err.message || 'चैप्टर स्क्रिप्ट बनाने में एरर आया।');
      setChapters((prev) => prev.map((c, i) => (i === idx ? { ...c, loading: false } : c)));
    }
  };

  const downloadFull20MinScript = () => {
    const combined = chapters
      .map((ch) => `=== ${ch.title} ===\n${ch.script || '(यह चैप्टर अभी जनरेट नहीं हुआ है)'}\n\n`)
      .join('\n');
    const fileContent = `CreatorFlow AI - 20 मिनट की पूरी स्क्रिप्ट\nटॉपिक: ${topic}\nभाषा: ${language}\n\n${combined}`;
    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = topic.slice(0, 25).replace(/[^a-zA-Z0-9\u0900-\u097F_-]/g, '_') || '20min_script';
    a.download = `CreatorFlow_20Min_${safeName}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // अपना Voice-over (MP3/WAV) अपलोड करना
  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
    const url = URL.createObjectURL(file);
    setCustomAudioUrl(url);
    setCustomAudioName(file.name);
    stopVideoPlayback();
  };

  // ऑटोमैटिक सीन-बाय-सीन वीडियो + AI इलस्ट्रेशन प्रॉम्प्ट जनरेटर
  const generateAutoVideo = async () => {
    if (!topic.trim()) {
      setError('वीडियो बनाने के लिए कृपया पहले ऊपर टॉपिक लिखें।');
      return;
    }

    stopVideoPlayback();
    setError('');
    setVideoLoading(true);
    setScenes([]);
    setCurrentSceneIdx(0);

    const sceneCount = format === 'short' ? 5 : format === 'long' ? 8 : 10;
    const scenePrompt = `You are a viral YouTube documentary producer.
Create a ${sceneCount}-scene storyboard about: "${topic}".
Language for narration: ${language}.
Tone: ${tone}.

Respond ONLY with a valid JSON array (no markdown fences, no extra text). Each object must have:
- "narration": 1-2 short engaging spoken sentences in ${language}.
- "visualQuery": 2-3 simple English keywords for searching stock video footage on Pixabay (e.g. "city night traffic", "person coding laptop").
- "imagePrompt": A detailed English AI image prompt for Midjourney/Ideogram/Leonardo describing this exact scene visually. Always end the prompt with: "2D cinematic digital illustration, warm vintage lighting, comic book art style, rich textures, 16:9 widescreen, no text".`;

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: scenePrompt }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'स्क्रिप्ट सीन बनाने में समस्या आई।');
      }

      const rawText: string = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jsonMatch = rawText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error('AI से सही सीन डेटा नहीं मिला। कृपया दोबारा क्लिक करें।');
      }

      const parsedScenes: { narration: string; visualQuery: string; imagePrompt?: string }[] = JSON.parse(jsonMatch[0]);

      const scenesWithVideos: Scene[] = await Promise.all(
        parsedScenes.map(async (scene) => {
          try {
            const vidRes = await fetch('/api/videos', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query: scene.visualQuery }),
            });
            const vidData = await vidRes.json();
            return {
              narration: scene.narration,
              visualQuery: scene.visualQuery,
              imagePrompt:
                scene.imagePrompt ||
                `${scene.visualQuery}, 2D cinematic digital illustration, warm vintage lighting, comic book art style, rich textures, 16:9 widescreen, no text`,
              videoUrl: vidData.videoUrl || null,
            };
          } catch {
            return {
              narration: scene.narration,
              visualQuery: scene.visualQuery,
              imagePrompt:
                scene.imagePrompt ||
                `${scene.visualQuery}, 2D cinematic digital illustration, warm vintage lighting, comic book art style, rich textures, 16:9 widescreen, no text`,
              videoUrl: null,
            };
          }
        })
      );

      setScenes(scenesWithVideos);
      setCurrentSceneIdx(0);
    } catch (err: any) {
      setError(err.message || 'ऑटो वीडियो बनाने में कुछ गड़बड़ हो गई।');
    } finally {
      setVideoLoading(false);
    }
  };

  const stopVideoPlayback = () => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    window.speechSynthesis?.cancel();
    if (sceneTimerRef.current) {
      clearInterval(sceneTimerRef.current);
      sceneTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const playSceneAt = (idx: number, sceneList: Scene[]) => {
    if (!isPlayingRef.current || idx >= sceneList.length) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      return;
    }

    setCurrentSceneIdx(idx);
    const scene = sceneList[idx];

    if (!('speechSynthesis' in window)) {
      setTimeout(() => playSceneAt(idx + 1, sceneList), 4500);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(scene.narration);
    utterance.lang = language === 'Hindi' ? 'hi-IN' : 'en-US';
    utterance.rate = 1.0;

    utterance.onend = () => {
      if (isPlayingRef.current) {
        playSceneAt(idx + 1, sceneList);
      }
    };

    utterance.onerror = () => {
      if (isPlayingRef.current) {
        playSceneAt(idx + 1, sceneList);
      }
    };

    window.speechSynthesis.speak(utterance);
  };

  const startVideoPlayback = () => {
    if (scenes.length === 0) return;
    stopVideoPlayback();
    isPlayingRef.current = true;
    setIsPlaying(true);

    if (customAudioUrl && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      let idx = 0;
      setCurrentSceneIdx(0);
      sceneTimerRef.current = window.setInterval(() => {
        idx = (idx + 1) % scenes.length;
        setCurrentSceneIdx(idx);
      }, 10000);
      audioRef.current.onended = () => {
        stopVideoPlayback();
      };
      return;
    }

    playSceneAt(0, scenes);
  };

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const copyAllImagePrompts = () => {
    const allPrompts = scenes
      .map((sc, i) => `सीन ${i + 1}: ${sc.narration}\nAI Image Prompt: ${sc.imagePrompt}`)
      .join('\n\n');
    copyText(allPrompts, 'all-prompts');
  };

  const downloadTxt = () => {
    const fileContent = `CreatorFlow AI - कंटेंट पैकेज\nटॉपिक: ${topic}\nफ़ॉर्मेट: ${format}\nभाषा: ${language}\n\n${result}`;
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

  const activeScene = scenes[currentSceneIdx];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <div className="flex justify-center items-center gap-2 mb-3 flex-wrap">
            <span className="inline-block bg-indigo-500/20 text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-500/30">
              AI SaaS for Creators
            </span>

            {isPro ? (
              <span className="inline-block bg-amber-500/20 text-amber-300 text-xs font-semibold px-3 py-1 rounded-full border border-amber-500/40">
                👑 PRO Unlimited Active
              </span>
            ) : (
              <>
                <span className="inline-block bg-slate-800 text-slate-300 text-xs font-medium px-3 py-1 rounded-full border border-slate-700">
                  आज की फ्री लिमिट: {Math.max(0, DAILY_LIMIT - usageCount)}/{DAILY_LIMIT} बाकी
                </span>
                <button
                  onClick={() => setShowProBox(!showProBox)}
                  className="inline-block bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-3 py-1 rounded-full transition cursor-pointer"
                >
                  👑 Unlock Pro
                </button>
              </>
            )}
          </div>

          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
            CreatorFlow AI
          </h1>
          <p className="text-slate-400 mt-2 text-sm md:text-base">
            20 मिनट की दमदार स्टोरीटेलिंग स्क्रिप्ट, AI इलस्ट्रेशन प्रॉम्प्ट, अपना Voice-over, और ऑटो Pixabay वीडियो।
          </p>
        </header>

        {showProBox && !isPro && (
          <div className="mb-6 bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 shadow-lg">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-base font-semibold text-amber-300">👑 Pro प्लान अनलॉक करें (Unlimited)</h2>
              <button
                onClick={() => setShowProBox(false)}
                className="text-slate-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-300 mb-3">
              अनलिमिटेड स्क्रिप्ट, टाइटल, थंबनेल और SEO पैकेज के लिए अपना Pro एक्सेस कोड डालें।
            </p>
            <div className="flex gap-2 flex-col sm:flex-row">
              <input
                type="text"
                placeholder="उदाहरण: PRO2026"
                value={proCodeInput}
                onChange={(e) => setProCodeInput(e.target.value)}
                className="flex-1 bg-slate-950 border border-amber-500/40 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
              />
              <button
                onClick={handleUnlockPro}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm px-5 py-2 rounded-lg transition cursor-pointer"
              >
                अनलॉक करें
              </button>
            </div>
            {proMessage && <p className="text-xs mt-2 text-amber-200">{proMessage}</p>}
          </div>
        )}

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-200 mb-1">
              वीडियो का टॉपिक (Topic) *
            </label>
            <textarea
              rows={2}
              placeholder="उदाहरण: US and Iran geopolitical tensions history and impact"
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
                onChange={(e) => setFormat(e.target.value as 'short' | 'long' | '20min')}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
              >
                <option value="20min">20+ Min Documentary (4 Chapters)</option>
                <option value="long">YouTube Long Video (8-10m)</option>
                <option value="short">Reels / YouTube Shorts (60s)</option>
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={generatePackage}
              disabled={loading || (!isPro && usageCount >= DAILY_LIMIT)}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-semibold py-3 rounded-xl text-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {loading ? 'पैकेज बन रहा है...' : '✨ SEO और थंबनेल'}
            </button>

            <button
              onClick={generate20MinOutline}
              disabled={outlineLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-semibold py-3 rounded-xl text-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {outlineLoading ? 'आउटलाइन बन रही है...' : '📚 20 मिनट की स्क्रिप्ट (4 चैप्टर)'}
            </button>

            <button
              onClick={generateAutoVideo}
              disabled={videoLoading}
              className="w-full bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-semibold py-3 rounded-xl text-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {videoLoading ? 'सीन और प्रॉम्प्ट बन रहे हैं...' : '🎬 वीडियो + AI इमेज प्रॉम्प्ट'}
            </button>
          </div>
        </div>

        {/* 20 मिनट की चैप्टर-बाय-चैप्टर स्क्रिप्ट सेक्शन */}
        {chapters.length > 0 && (
          <div className="mt-8 bg-slate-900 border border-emerald-500/40 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <h2 className="text-lg font-semibold text-emerald-300">
                  📚 20 मिनट की पूरी स्क्रिप्ट (4 चैप्टर × ~5 मिनट)
                </h2>
                <p className="text-xs text-slate-400">
                  हर चैप्टर के सामने बटन दबाएँ—दमदार हुक और सस्पेंस वाली ~700 शब्दों की स्क्रिप्ट तैयार होगी।
                </p>
              </div>
              <button
                onClick={downloadFull20MinScript}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition cursor-pointer"
              >
                ⬇️ पूरी 20 Min स्क्रिप्ट (.TXT)
              </button>
            </div>

            {chapters.map((ch, idx) => (
              <div key={idx} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-200">{ch.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{ch.summary}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => generateChapterScript(idx)}
                      disabled={ch.loading}
                      className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white text-xs px-3 py-1.5 rounded-lg transition cursor-pointer"
                    >
                      {ch.loading ? 'लिख रहा है...' : ch.script ? '🔄 दोबारा लिखें' : '✍️ 5 Min स्क्रिप्ट लिखें'}
                    </button>
                    {ch.script && (
                      <button
                        onClick={() => copyText(ch.script, `ch-${idx}`)}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-1.5 rounded-lg border border-slate-700 cursor-pointer"
                      >
                        {copiedId === `ch-${idx}` ? '✅ कॉपी!' : '📋 कॉपी'}
                      </button>
                    )}
                  </div>
                </div>
                {ch.script && (
                  <div className="whitespace-pre-wrap text-sm text-slate-200 leading-relaxed border-t border-slate-800 pt-3 max-h-80 overflow-y-auto">
                    {ch.script}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ऑटो वीडियो + AI इमेज प्रॉम्प्ट + अपना Voice-over प्लेयर */}
        {scenes.length > 0 && activeScene && (
          <div className="mt-8 bg-slate-900 border border-cyan-500/40 rounded-2xl p-6 shadow-xl">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
              <div>
                <h2 className="text-lg font-semibold text-cyan-300">
                  🎬 आपका तैयार AI वीडियो (सीन {currentSceneIdx + 1}/{scenes.length})
                </h2>
                <p className="text-xs text-slate-400">
                  विज़ुअल कीवर्ड: {activeScene.visualQuery}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <label className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold px-3 py-2 rounded-lg transition cursor-pointer">
                  🎙️ अपना Voice-over (MP3)
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                </label>

                {!isPlaying ? (
                  <button
                    onClick={startVideoPlayback}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition cursor-pointer"
                  >
                    ▶️ {customAudioUrl ? 'अपनी आवाज़ के साथ प्ले करें' : 'पूरा वीडियो + आवाज़ प्ले करें'}
                  </button>
                ) : (
                  <button
                    onClick={stopVideoPlayback}
                    className="bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition cursor-pointer"
                  >
                    ⏹ रोकें (Stop)
                  </button>
                )}
              </div>
            </div>

            {customAudioName && (
              <div className="mb-3 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 flex justify-between items-center">
                <span>🎙️ अपलोड किया गया Voice-over: {customAudioName}</span>
                <button
                  onClick={() => {
                    stopVideoPlayback();
                    if (customAudioUrl) URL.revokeObjectURL(customAudioUrl);
                    setCustomAudioUrl(null);
                    setCustomAudioName('');
                  }}
                  className="text-red-300 hover:text-red-200 cursor-pointer"
                >
                  हटाएँ
                </button>
              </div>
            )}

            {customAudioUrl && <audio ref={audioRef} src={customAudioUrl} className="hidden" />}

            <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 aspect-video flex items-center justify-center">
              {activeScene.videoUrl ? (
                <video
                  key={activeScene.videoUrl}
                  src={activeScene.videoUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <p className="text-slate-500 text-sm">इस सीन के लिए Pixabay वीडियो नहीं मिला।</p>
              )}

              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-4 text-center">
                <p className="text-sm md:text-base font-medium text-white drop-shadow">
                  {activeScene.narration}
                </p>
              </div>
            </div>

            {/* वर्तमान सीन का AI इलस्ट्रेशन प्रॉम्प्ट */}
            <div className="mt-4 bg-slate-950 border border-purple-500/40 rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <span className="text-xs font-semibold text-purple-300">
                  🎨 AI इलस्ट्रेशन प्रॉम्प्ट (सीन {currentSceneIdx + 1} — Midjourney / Ideogram / Leonardo के लिए)
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => copyText(activeScene.imagePrompt, `prompt-${currentSceneIdx}`)}
                    className="bg-purple-600 hover:bg-purple-500 text-white text-xs px-3 py-1 rounded-lg transition cursor-pointer"
                  >
                    {copiedId === `prompt-${currentSceneIdx}` ? '✅ कॉपी!' : '📋 यह प्रॉम्प्ट कॉपी करें'}
                  </button>
                  <button
                    onClick={copyAllImagePrompts}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 py-1 rounded-lg border border-slate-700 transition cursor-pointer"
                  >
                    {copiedId === 'all-prompts' ? '✅ सभी कॉपी!' : '📋 सभी प्रॉम्प्ट्स कॉपी करें'}
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-mono bg-slate-900 p-3 rounded-lg border border-slate-800">
                {activeScene.imagePrompt}
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {scenes.map((sc, i) => (
                <button
                  key={i}
                  onClick={() => {
                    stopVideoPlayback();
                    setCurrentSceneIdx(i);
                  }}
                  className={`text-left p-3 rounded-xl border text-xs transition cursor-pointer ${
                    i === currentSceneIdx
                      ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <span className="font-semibold block mb-1">सीन {i + 1}</span>
                  <span className="line-clamp-2">{sc.narration}</span>
                </button>
              ))}
            </div>
          </div>
        )}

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
