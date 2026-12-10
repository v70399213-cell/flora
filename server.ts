import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientOrQuotaError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    status === 503 ||
    raw.includes('429') ||
    raw.includes('503') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('UNAVAILABLE')
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getFriendlyErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      message: 'API key is not configured. Please check your Settings > Secrets panel.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please verify your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Gemini API quota limit reached. Please wait a moment and try again, or select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message: 'The AI service is temporarily experiencing high demand. Please try again in a few seconds.',
    };
  }
  return {
    status: 500,
    message: 'Unable to complete the botanical analysis right now. Please try again.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.post('/api/analyze-leaf', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please select or capture a leaf photo first.' });
        return;
      }

      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const resolvedMime =
        typeof mimeType === 'string' && mimeType.startsWith('image/')
          ? mimeType
          : 'image/jpeg';

      const ai = getGeminiClient();

      const leafContents = {
        parts: [
          {
            inlineData: {
              mimeType: resolvedMime,
              data: cleanBase64,
            },
          },
          {
            text:
              'Analyze this photo as an expert botanist and plant pathologist. ' +
              'First determine if the photo shows a plant, leaf, stem, or foliage (isPlant). ' +
              'If it is a plant or leaf, identify its common name and scientific name, assess whether it is "Healthy" or "Diseased", ' +
              'identify any specific disease, pest, or nutrient deficiency (or "None" if healthy), ' +
              'provide 3 to 4 concise bullet points on symptoms and causes, and 3 to 5 clear, step-by-step treatment and care tips. ' +
              'If the image does not show a plant or leaf, set isPlant to false and gently explain in symptomsAndCauses that a clear close-up of a plant leaf is needed.',
          },
        ],
      };

      const leafSchema = {
        type: Type.OBJECT,
        properties: {
          isPlant: {
            type: Type.BOOLEAN,
            description: 'True if the photo depicts a plant, leaf, or foliage; false otherwise.',
          },
          commonName: {
            type: Type.STRING,
            description: 'Common English name of the plant species, or "Not a plant" if isPlant is false.',
          },
          scientificName: {
            type: Type.STRING,
            description: 'Botanical Latin binomial name (e.g., Monstera deliciosa), or "N/A" if not a plant.',
          },
          healthStatus: {
            type: Type.STRING,
            description: 'Strictly either "Healthy" or "Diseased".',
          },
          diseaseIdentified: {
            type: Type.STRING,
            description: 'Name of the disease, pest, or deficiency, or "None" if healthy.',
          },
          symptomsAndCauses: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 4 short bullet points explaining observed symptoms and why they happen.',
          },
          treatmentAndCareTips: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 5 clear step-by-step actions to cure and care for the plant.',
          },
        },
        required: [
          'isPlant',
          'commonName',
          'scientificName',
          'healthStatus',
          'diseaseIdentified',
          'symptomsAndCauses',
          'treatmentAndCareTips',
        ],
      };

      const systemInstruction =
        'You are flora, an accurate, practical plant species identifier and plant leaf pathologist. ' +
        'Always return valid JSON matching the schema. Keep language clear, friendly, and directly actionable for home gardeners and growers.';

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: leafContents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: leafSchema,
          },
        });
      } catch (primaryErr) {
        if (!isTransientOrQuotaError(primaryErr)) {
          throw primaryErr;
        }
        await delay(500);
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: leafContents,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: leafSchema,
          },
        });
      }

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      const normalizedStatus =
        typeof parsed.healthStatus === 'string' &&
        parsed.healthStatus.toLowerCase().includes('diseas')
          ? 'Diseased'
          : 'Healthy';

      res.json({
        isPlant: Boolean(parsed.isPlant),
        commonName: parsed.commonName || 'Unknown Plant',
        scientificName: parsed.scientificName || 'Species undetermined',
        healthStatus: normalizedStatus,
        diseaseIdentified:
          normalizedStatus === 'Healthy'
            ? 'None'
            : parsed.diseaseIdentified || 'Unidentified leaf stress',
        symptomsAndCauses: Array.isArray(parsed.symptomsAndCauses)
          ? parsed.symptomsAndCauses
          : [],
        treatmentAndCareTips: Array.isArray(parsed.treatmentAndCareTips)
          ? parsed.treatmentAndCareTips
          : [],
      });
    } catch (err) {
      console.error('Error in /api/analyze-leaf:', err);
      const { status, message } = getFriendlyErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/search-plant', async (req, res) => {
    try {
      const { query } = req.body as { query?: string };
      const trimmed = typeof query === 'string' ? query.trim() : '';

      if (!trimmed) {
        res.status(400).json({ error: 'Please enter a plant question or search term.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction =
        'You are flora, a botanical encyclopedia and plant care search assistant. ' +
        'Give accurate, clear, well-structured answers about plant species, leaf diseases, pests, watering, sunlight, soil, and propagation. ' +
        'Use short paragraphs and clean bullet points when helpful so mobile readers can scan quickly. ' +
        'If the user asks something unrelated to plants or gardening, still answer helpfully or gently relate botanical guidance if relevant.';

      const attempts: Array<() => Promise<Awaited<ReturnType<typeof ai.models.generateContent>>>> = [
        () =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: trimmed,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              tools: [{ googleSearch: {} }],
            },
          }),
        () =>
          ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: trimmed,
            config: {
              systemInstruction,
              tools: [{ googleSearch: {} }],
            },
          }),
        () =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: trimmed,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          }),
        () =>
          ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: trimmed,
            config: {
              systemInstruction,
            },
          }),
      ];

      let response;
      let lastError: unknown;
      for (const runAttempt of attempts) {
        try {
          response = await runAttempt();
          break;
        } catch (attemptErr) {
          lastError = attemptErr;
          if (!isTransientOrQuotaError(attemptErr)) {
            throw attemptErr;
          }
          await delay(300);
        }
      }

      if (!response) {
        throw lastError ?? new Error('Failed to generate plant search answer.');
      }

      const answer = (response.text ?? '').trim();
      const rawChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];

      for (const chunk of rawChunks) {
        const web = (chunk as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      res.json({
        answer: answer || 'No answer was returned for that query. Please try rephrasing.',
        sources: sources.slice(0, 5),
      });
    } catch (err) {
      console.error('Error in /api/search-plant:', err);
      const { status, message } = getFriendlyErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`flora server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start flora server:', err);
  process.exit(1);
});
