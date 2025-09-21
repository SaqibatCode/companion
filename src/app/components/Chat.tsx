'use client';
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import type { ChatMessage } from '../lib/types';

interface Store {
  persona: string;
  mode: 'friendly' | 'flirty' | 'spicy';
  setPersona: (p: string) => void;
  setMode: (m: 'friendly' | 'flirty' | 'spicy') => void;
}

const useStore = create<Store>((set) => ({
  persona: 'Nova',
  mode: 'friendly',
  setPersona: (persona) => set({ persona }),
  setMode: (mode) => set({ mode }),
}));

// ---- Your ElevenLabs voices ----
// IMPORTANT: these must be real voice_id values from the ElevenLabs dashboard
const VOICES = [
  { id: 'OYTbf65OHHFELVut7v2H', label: 'Rachel (demo)' },
  // { id: 'YOUR_VOICE_ID', label: 'Custom Bella' },
  // { id: 'YOUR_VOICE_ID_2', label: 'Custom Ava' },
];

export default function Chat() {
  const { persona, mode, setPersona, setMode } = useStore();
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', content: `Hi, I'm ${persona}. How are you feeling today?` },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Voice + mic
  const [voiceId, setVoiceId] = useState<string>(VOICES[0].id);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // TTS guards
  const ttsInFlight = useRef(false);
  const lastTtsHash = useRef<string>('');

  const endRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ---- Helpers
  function hash(s: string) {
    // tiny fast string hash to dedupe identical TTS requests
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return String(h);
  }

  async function speak(text: string) {
    if (!text.trim()) return;

    const h = hash(text + '|' + voiceId);
    if (h === lastTtsHash.current) return;          // prevent duplicate plays
    if (ttsInFlight.current) return;                // prevent parallel plays

    ttsInFlight.current = true;
    lastTtsHash.current = h;

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: voiceId }), // voice must be a real voice_id
      });

      if (!res.ok) {
        const errText = await res.text();
        console.error('TTS failed:', errText);
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      audio.play();
    } catch (e) {
      console.error('TTS fetch/play error:', e);
    } finally {
      ttsInFlight.current = false;
    }
  }

  // Setup STT
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('SpeechRecognition not supported');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
  }, []);

  function toggleMic() {
    if (!recognitionRef.current) return;
    if (listening) recognitionRef.current.stop();
    else recognitionRef.current.start();
    setListening((v) => !v);
  }

  async function sendMessage() {
    const text = input.trim();
    if (!text || loading) return;
    setInput('');

    const history = [...messages, { role: 'user' as const, content: text }];
    setMessages(history);
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history, persona, mode }),
      });
      if (!res.body) throw new Error('No stream');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);
      let acc = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const copy = [...prev];
          const last = copy[copy.length - 1];
          if (last && last.role === 'assistant') last.content = acc;
          return copy;
        });
      }

      // ✅ Stream is complete; speak ONCE with final text
      if (acc.trim()) speak(acc);
    } catch (e) {
      console.error(e);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Oops, something went wrong.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="p-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          className="border border-neutral-300 rounded-lg px-3 py-2 w-44 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400"
          value={persona}
          onChange={(e) => setPersona(e.target.value)}
          title="Persona name"
        />
        <select
          className="border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400"
          value={mode}
          onChange={(e) => setMode(e.target.value as any)}
          title="Mode"
        >
          <option value="friendly">Friendly</option>
          <option value="flirty">Flirty</option>
          <option value="spicy">Spicy</option>
        </select>

        {/* Mic (STT) */}
        <button
          onClick={toggleMic}
          className={`rounded-lg px-3 py-2 text-sm border ${listening ? 'bg-red-500 text-white' : ''}`}
          title="Speak"
        >
          {listening ? '🎙️ Stop' : '🎙️ Speak'}
        </button>

        {/* Voice select */}
        <select
          className="border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400"
          value={voiceId}
          onChange={(e) => setVoiceId(e.target.value)}
          title="ElevenLabs voice"
        >
          {VOICES.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {/* Messages */}
      <div className="mt-4 h-[60vh] overflow-y-auto space-y-3 px-1">
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'assistant' ? 'text-left' : 'text-right'}>
            <div
              className={`inline-block max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-[15px] leading-relaxed shadow-sm ${
                m.role === 'assistant'
                  ? 'bg-neutral-100 text-neutral-900'
                  : 'bg-neutral-900 text-white'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="mt-4 grid grid-cols-[1fr_auto] gap-3">
        <textarea
          className="border border-neutral-300 rounded-xl p-3 min-h-[72px] text-[15px] leading-relaxed placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-400"
          placeholder={
            loading ? 'Thinking…' : 'Type a message… (Enter to send, Shift+Enter for new line)'
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={loading}
        />
        <button
          onClick={sendMessage}
          disabled={loading}
          className="rounded-xl px-5 py-3 bg-neutral-900 text-white text-sm font-medium shadow-sm disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}
