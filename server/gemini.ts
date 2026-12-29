import { GoogleGenAI } from '@google/genai';

export function isServerGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getClient(apiKeyOverride?: string): GoogleGenAI {
  const key = apiKeyOverride?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error(
      'No server Gemini key is configured. Add GEMINI_API_KEY in Settings > Secrets, or supply a provider key in the AI Pool.'
    );
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function generateWithGemini(params: {
  prompt: string;
  systemInstruction?: string;
  model?: string;
  apiKeyOverride?: string;
}): Promise<string> {
  const ai = getClient(params.apiKeyOverride);
  const model = params.model?.trim() || 'gemini-helium';
  const interaction = await ai.interactions.create({
    model,
    input: params.prompt,
    system_instruction: params.systemInstruction,
    store: false,
  });
  return (interaction.output_text || '').trim();
}
