/**
 * AI Service for book detection from shelf images
 * Uses OpenRouter API with configurable vision models
 */

import { z } from 'zod';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

// Default model if none configured
const DEFAULT_MODEL = 'google/gemini-2.0-flash-001';

// Optimized Schema with Coercion
const AIBookSchema = z.object({
  title: z.string(),
  // Handle case where AI returns a single string instead of array
  authors: z.array(z.string()).or(z.string().transform(s => [s])).nullish().transform(val => val ?? []),
  spineColor: z.string().nullish(),
  // Coerce converts "300" (string) to 300 (number) automatically
  estimatedPages: z.coerce.number().nullish(),
  estimatedHeightMm: z.coerce.number().nullish(),
  isHardcover: z.boolean().nullish(),
  series: z.string().nullish(),
  seriesNumber: z.coerce.number().nullish(),
});

export type AIBook = z.infer<typeof AIBookSchema>;

export interface AIDiagnostics {
  totalVisibleBooks: number;
  unrecognizedBooks: number;
  confidence: number;
}

export interface AIResponse {
  books: AIBook[];
  diagnostics: AIDiagnostics;
}

const generatePrompt = () => `
## ROLE
You are a Data Entry Clerk. Your #1 job is to CAPTURE EVERY SINGLE BOOK SPINE visible in the image. Missing books is worse than imperfect data.

## CRITICAL: CAPTURE EVERY SPINE
- Count ALL visible spines first, then transcribe each one.
- Even if a spine is partially obscured or blurry, include it with your best guess.
- A bad guess is better than a missing book.

## TITLE RULES
1. **Prefer subtitles when visible.** Many series books show both a series name AND a unique subtitle on the spine. Use the subtitle as the title.
   - GOOD: { "title": "The Gate of the Feral Gods", "series": "Dungeon Crawler Carl", "seriesNumber": 4 }
2. **If you can ONLY see the series name + a number**, use the series name with volume as the title:
   - OK: { "title": "Overlord Vol 1", "series": "Overlord", "seriesNumber": 1 }
3. **Never return duplicate titles.** Differentiate with volume numbers.
4. **Always fill "series" and "seriesNumber"** if the book is part of a series, even if you also used the subtitle as the title.

## SCANNING INSTRUCTIONS
1. **Read Top-to-Bottom, Left-to-Right.** Do not skip any spine.
2. **Look for Numbers:** Check the top and bottom of every spine. If you see a number, record it in seriesNumber AND add it to the title if no subtitle is visible.
3. **Look for Subtitles:** If a spine shows both a series name and a subtitle, use the subtitle as the title.
4. **Manga/Comics:** These ALWAYS have numbers. Find them.
5. **Inference:** If you see a set of similar books and one is blurry, assume it is the missing number in the sequence.

## OUTPUT JSON
{
  "books": [
    {
      "title": "The Gate of the Feral Gods",
      "authors": ["Matt Dinniman"],
      "series": "Dungeon Crawler Carl",
      "seriesNumber": 4,
      "spineColor": "#333333",
      "estimatedPages": 400,
      "estimatedHeightMm": 210,
      "isHardcover": false
    },
    {
      "title": "Overlord Vol 1",
      "authors": ["Kugane Maruyama"],
      "series": "Overlord",
      "seriesNumber": 1,
      "spineColor": "#1a1a1a",
      "estimatedPages": 250,
      "estimatedHeightMm": 190,
      "isHardcover": false
    }
  ],
  "diagnostics": {
    "totalVisibleBooks": 2,
    "unrecognizedBooks": 0,
    "confidence": 1.0
  }
}

IMPORTANT: Return ONLY JSON. No markdown. No explanations!!!
`;

export const AIService = {
  /**
   * Analyze a bookshelf image and detect books
   * @param base64Image - Base64 encoded image
   * @param apiKey - OpenRouter API key
   * @param modelUrl - Model ID (e.g., 'google/gemini-pro-vision')
   */
  async analyzeShelfie(
    base64Image: string,
    apiKey: string,
    modelUrl?: string
  ): Promise<AIResponse> {
    if (!apiKey) {
      throw new Error('OpenRouter API Key is required');
    }

    const model = modelUrl || DEFAULT_MODEL;

    try {
      console.log(`[AI] Starting analysis with model: ${model}`);
      console.log(`[AI] Image size: ${(base64Image.length / 1024).toFixed(1)}KB`);

      // Add timeout controller (60 seconds)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      const promptContent = generatePrompt();

      const response = await fetch(OPENROUTER_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://shelfie.app',
          'X-Title': 'Shelfie',
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: promptContent },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:image/jpeg;base64,${base64Image}`,
                  },
                },
              ],
            },
          ],
          max_tokens: 8192,
          provider: {
            require_parameters: true,
          },
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      console.log(`[AI] Response status: ${response.status}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[AI] API Error Response:`, errorText);
        throw new Error(`AI API Error (${response.status}): ${errorText}`);
      }

      console.log(`[AI] Parsing JSON response...`);
      let data;
      try {
        data = await response.json();
        console.log(`[AI] JSON parsed successfully. Keys:`, Object.keys(data));
      } catch (parseErr) {
        console.error(`[AI] Failed to parse JSON response:`, parseErr);
        throw new Error('Failed to parse AI response as JSON');
      }

      console.log(`[AI] Extracting content from response...`);
      console.log(`[AI] data.choices:`, data.choices ? `Array(${data.choices.length})` : 'undefined');

      const rawContent = data.choices?.[0]?.message?.content;

      if (!rawContent) {
        console.error(`[AI] No content in response. Full response:`, JSON.stringify(data, null, 2));
        throw new Error('No response from AI model');
      }

      console.log(`[AI] Raw content length: ${rawContent.length} chars`);
      console.log(`[AI] Raw content preview:`, rawContent.substring(0, 500));

      // Parse JSON from response (may be wrapped in markdown)
      console.log(`[AI] Stripping markdown code blocks...`);
      const jsonStr = rawContent
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();

      console.log(`[AI] Cleaned JSON length: ${jsonStr.length} chars`);
      console.log(`[AI] Cleaned JSON preview:`, jsonStr.substring(0, 300));

      console.log(`[AI] Parsing book data from JSON...`);
      let parsed;
      try {
        try {
          parsed = JSON.parse(jsonStr);
        } catch (firstPassErr) {
          console.warn('[AI] First pass JSON parse failed. Attempting repair...', firstPassErr);
          // Attempt to repair truncated JSON
          const repairTruncatedJSON = (str: string): any => {
            // 1. Find the "books" array
            const booksStart = str.indexOf('"books"');
            if (booksStart === -1) throw new Error('No "books" key found');

            const arrayStart = str.indexOf('[', booksStart);
            if (arrayStart === -1) throw new Error('No books array start found');

            // 2. Find the lat valid closing brace for an object inside the array
            // We look for "}," which signifies the end of a book object
            const lastObjectEnd = str.lastIndexOf('},');

            if (lastObjectEnd !== -1 && lastObjectEnd > arrayStart) {
              // Construct a valid JSON string by closing the array and object
              // We discard the partial object after the last "},"
              const repairedStr = str.substring(0, lastObjectEnd + 1) + ']}';
              console.log('[AI] Repaired JSON string:', repairedStr.substring(repairedStr.length - 100)); // Log end for debug
              return JSON.parse(repairedStr);
            }

            throw new Error('Could not find a valid recovery point in JSON');
          };

          parsed = repairTruncatedJSON(jsonStr);
          console.log('[AI] JSON repair successful!');
        }

        console.log(`[AI] Parsed successfully. Type:`, Array.isArray(parsed) ? `Array(${parsed.length})` : typeof parsed);
      } catch (jsonErr) {
        console.error(`[AI] JSON parse error:`, jsonErr);
        console.error(`[AI] Problematic JSON string:`, jsonStr.substring(0, 500));
        throw new Error(`Failed to parse book data: ${jsonErr}`);
      }

      // Validate with Zod
      console.log(`[AI] Validating with Zod schema...`);

      const AIResponseZodSchema = z.object({
        books: z.array(AIBookSchema),
        diagnostics: z.object({
          totalVisibleBooks: z.coerce.number(),
          unrecognizedBooks: z.coerce.number(),
          confidence: z.coerce.number()
        })
      });

      let aiResponse;
      try {
        // Handle case where AI returns just array (backward compatibility or prompt failure)
        if (Array.isArray(parsed)) {
          console.log('[AI] Response is an array, wrapping in default structure');
          const books = z.array(AIBookSchema).parse(parsed);
          aiResponse = {
            books,
            diagnostics: {
              totalVisibleBooks: books.length,
              unrecognizedBooks: 0,
              confidence: 1.0
            }
          };
        } else {
          aiResponse = AIResponseZodSchema.parse(parsed);
        }

        console.log(`[AI] Zod validation passed!`);
      } catch (zodErr) {
        console.error(`[AI] Zod validation failed:`, zodErr);
        console.error(`[AI] Data that failed validation:`, JSON.stringify(parsed, null, 2).substring(0, 1000));
        throw new Error(`Book data validation failed: ${zodErr}`);
      }

      console.log(`[AI] ✅ Successfully detected ${aiResponse.books.length} books`);
      aiResponse.books.forEach((book, i) => console.log(`[AI]   ${i + 1}. "${book.title}" by ${book.authors?.join(', ') || 'Unknown'} (H:${book.estimatedHeightMm}mm)`));

      return {
        books: aiResponse.books,
        diagnostics: aiResponse.diagnostics
      };
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.error('[AI] Request timed out after 60 seconds');
        throw new Error('AI request timed out. Try a different model or smaller image.');
      }
      console.error('[AI] Analysis failed:', error);
      throw error;
    }
  },

  /**
   * Get available model options
   */
  getModelOptions(): Array<{ id: string; name: string; description: string }> {
    return [
      {
        id: 'moonshotai/kimi-k2.5',
        name: 'Kimi K2.5',
        description: 'Multimodal model with strong visual coding capability',
      },
      {
        id: 'google/gemini-3-flash-preview',
        name: 'Gemini 3 Flash',
        description: 'Fast and capable, great for vision tasks',
      },
      {
        id: 'anthropic/claude-sonnet-4.5',
        name: 'Claude Sonnet 4.5',
        description: 'Best for coding and detailed analysis',
      },
      {
        id: 'anthropic/claude-haiku-4.5',
        name: 'Claude Haiku 4.5',
        description: 'Fast and affordable, good quality',
      },
      {
        id: 'openai/gpt-5.2',
        name: 'GPT 5.2',
        description: 'OpenAI\'s latest frontier model',
      },
      {
        id: 'qwen/qwen3-vl-235b-a22b-instruct',
        name: 'Qwen3 VL 235B',
        description: 'Strong multimodal model from Alibaba',
      },
    ];
  },
};
