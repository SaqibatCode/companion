import { NextRequest } from 'next/server';
import { buildSystemPrompt, toOllamaMessages } from '@/app/lib/prompts';
import type { ChatRequestBody } from '@/app/lib/types';

export const runtime = 'nodejs'; // ensure Node features available

function violatesHardRules(text: string) {
  // Super-light local safety checks (it’s your private app, still good to have)
  const underage = /(\bI am|I\'m|im)\s*(?:1[0-7]|[0-9])\b/i;
  const agePlay = /(schoolgirl|underage|teen roleplay)/i;
  return underage.test(text) || agePlay.test(text);
}

export async function POST(req: NextRequest) {
  const { messages, persona, mode }: ChatRequestBody = await req.json();
  if (!messages || !Array.isArray(messages)) {
    return new Response('Bad Request', { status: 400 });
  }

  // Simple input guard
  const latest = messages[messages.length - 1]?.content || '';
  if (violatesHardRules(latest)) {
    const safe = 'Let\'s keep it safe and adult. I can\'t engage with underage or age-play themes.';
    return new Response(safe, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }

  const system = buildSystemPrompt(persona, mode);
  const body = {
    model: process.env.OLLAMA_MODEL || 'llama3.1:8b',
    stream: true,
    messages: toOllamaMessages(messages, system)
  };

  const host = process.env.OLLAMA_HOST || 'http://localhost:11434';
  const ollama = await fetch(`${host}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!ollama.ok || !ollama.body) {
    return new Response('Ollama error', { status: 500 });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = ollama.body!.getReader();
      let buffer = '';
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // Ollama streams JSON per line
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const json = JSON.parse(line);
              if (json.done) continue;
              const token: string = json.message?.content ?? '';
              if (token) controller.enqueue(encoder.encode(token));
            } catch (_) {
              // ignore partial JSON
            }
          }
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}