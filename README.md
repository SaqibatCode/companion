# Private Companion (Local Next.js + Ollama + ElevenLabs TTS)

A simple, private companion chat app:

* **LLM**: runs locally via **Ollama** (default: `llama3.1:8b`)
* **Frontend**: **Next.js (App Router)**
* **Voice**: optional **ElevenLabs** Text-to-Speech (choose voices)
* **Mic**: browser Speech-to-Text (Web Speech API)

> Public-safe prompts by default (friendly/flirty/spicy are SFW).
> Your personal, spicier prompts should live in a private branch or `.env` (not committed).

---

## 1) Prerequisites

* **Node.js 18+** (20+ recommended)
* **pnpm** or **npm**
* **Ollama** installed: [https://ollama.com/download](https://ollama.com/download)
* (Optional) **NVIDIA GPU** with recent drivers for faster inference
* (Optional) **ElevenLabs** account + API key for realistic TTS

---

## 2) Clone & Install
    
```bash
git clone <your-repo-url>
cd <repo-folder>
# choose one:
pnpm install
# or
npm install
```

---

## 3) Models (Ollama)

Install at least one local model (default used by the app is `llama3.1:8b`):

```bash
ollama pull llama3.1:8b
# optional faster/smaller alternatives:
# ollama pull qwen2.5:7b
# ollama pull phi3:3.8b
```

Run (service usually starts automatically):

```bash
ollama serve
```

Check it’s working:

```bash
ollama run llama3.1:8b -p "hello"
```

> If you’re on Windows + NVIDIA, Ollama should auto-use CUDA.
> You can verify during a chat with `nvidia-smi`.

---

## 4) Environment Variables

Create **`.env.local`** in the project root:

```env
# Where your local Ollama listens (default)
OLLAMA_HOST=http://127.0.0.1:11434

# Default model to ask (fallback if not passed from UI)
OLLAMA_MODEL=llama3.1:8b

# Optional: enable ElevenLabs TTS (leave empty to disable voice)
ELEVENLABS_API_KEY=your_elevenlabs_key_here
```

> Tip: don’t commit `.env.local`.

---

## 5) Run Dev Server

```bash
# choose one:
pnpm dev
# or
npm run dev
```

Open: [http://localhost:3000](http://localhost:3000)

* Type messages, or click **🎙️ Speak** to dictate.
* Pick **mode** (Friendly / Flirty / Spicy — all SFW).
* Pick **voice** (if ElevenLabs is configured).

---

## 6) Where Things Live

* **App UI**: `src/app/components/Chat.tsx`

  * Mic (STT), voice dropdown, and the **single-call TTS** after each reply.
* **LLM API**: `src/app/api/chat/route.ts`

  * Streams tokens from Ollama (`/api/chat` on Ollama).
* **TTS API**: `src/app/api/tts/route.ts`

  * Proxies your text to ElevenLabs and returns `audio/mpeg`.
* **Prompts**: `src/app/lib/prompts.ts`

  * Clean, public-safe defaults.

---

## 7) ElevenLabs (optional but recommended)

1. Put your **API key** in `.env.local` as `ELEVENLABS_API_KEY`.
2. Get a **voice\_id** from ElevenLabs dashboard.
3. Update `Chat.tsx` `VOICES` array with your preferred voices.

---

## 8) Notes

* First-time inference may take a few seconds (cold start).
* Smaller models = faster replies.
* ElevenLabs has request limits — app is set to only call once per assistant reply.

---

## License

MIT — build and share responsibly.
