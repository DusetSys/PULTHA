import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Process base64 in chunks to prevent memory issues
function processBase64Chunks(base64String: string, chunkSize = 32768): Uint8Array {
  const chunks: Uint8Array[] = [];
  let position = 0;
  
  while (position < base64String.length) {
    const chunk = base64String.slice(position, position + chunkSize);
    const binaryChunk = atob(chunk);
    const bytes = new Uint8Array(binaryChunk.length);
    
    for (let i = 0; i < binaryChunk.length; i++) {
      bytes[i] = binaryChunk.charCodeAt(i);
    }
    
    chunks.push(bytes);
    position += chunkSize;
  }

  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    const audioBase64 = formData.get("audioBase64") as string | null;
    const language = formData.get("language") as string | null;
    
    const ELEVENLABS_API_KEY = Deno.env.get('ELEVENLABS_API_KEY');

    if (!ELEVENLABS_API_KEY) {
      throw new Error('ELEVENLABS_API_KEY is not configured');
    }

    let audioBlob: Blob;

    if (audioFile) {
      audioBlob = audioFile;
    } else if (audioBase64) {
      // Remove data URL prefix if present
      const base64Data = audioBase64.replace(/^data:audio\/\w+;base64,/, '');
      const binaryAudio = processBase64Chunks(base64Data);
      audioBlob = new Blob([binaryAudio.buffer as ArrayBuffer], { type: 'audio/webm' });
    } else {
      throw new Error('No audio data provided');
    }

    // Map language codes to ElevenLabs format
    const languageMap: Record<string, string> = {
      'pt': 'por',
      'en': 'eng',
      'es': 'spa',
      'fr': 'fra',
    };
    const languageCode = languageMap[language || 'pt'] || 'por';

    console.log(`Transcribing audio: ${audioBlob.size} bytes, language: ${languageCode}`);

    const apiFormData = new FormData();
    apiFormData.append("file", audioBlob, "audio.webm");
    apiFormData.append("model_id", "scribe_v1");
    apiFormData.append("language_code", languageCode);

    const response = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
      },
      body: apiFormData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('ElevenLabs STT API error:', response.status, errorText);
      throw new Error(`ElevenLabs API error: ${response.status}`);
    }

    const transcription = await response.json();

    console.log('Transcription result:', transcription.text?.substring(0, 100));

    return new Response(
      JSON.stringify({ 
        text: transcription.text || '',
        words: transcription.words || []
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in elevenlabs-stt function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
