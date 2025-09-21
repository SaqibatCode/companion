// app/api/tts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    if (!process.env.ELEVENLABS_API_KEY) {
      return NextResponse.json({ error: "Missing ELEVENLABS_API_KEY" }, { status: 500 });
    }

    const { text, voice } = await req.json();
    if (!text || !voice) {
      return NextResponse.json({ error: "Missing text or voice (voice_id)" }, { status: 400 });
    }

    const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });

    const audioStream = await client.textToSpeech.convert(voice, {
      text,
      modelId: "eleven_turbo_v2_5",          // consider 'eleven_turbo_v2_5' to save credits
      outputFormat: "mp3_44100_128",
      voice_settings: { stability: 0.35, similarity_boost: 0.85 },
    });

    // ✅ Convert the SDK stream to ArrayBuffer
    const arrayBuffer = await new Response(audioStream as any).arrayBuffer();

    return new NextResponse(arrayBuffer, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (err: any) {
    // 429s show up here when you fired multiple at once
    console.error("ElevenLabs TTS error:", err?.response ?? err);
    const msg =
      err?.response?.statusText ||
      err?.message ||
      "TTS failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
