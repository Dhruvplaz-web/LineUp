import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { runSearchQuery } from '../lib/searchService.js';

const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Enter a part name or number').max(120),
  lat: z.coerce.number().min(-90).max(90).default(21.1),
  lng: z.coerce.number().min(-180).max(180).default(78.99),
  urgency: z.enum(['normal', 'line_down']).default('normal'),
});

export const searchRouter = Router();

searchRouter.get('/search', (req: Request, res: Response) => {
  const parsed = searchQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid search parameters',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  res.json(runSearchQuery(parsed.data));
});

// Optional AI explanation endpoint (OFF by default when ANTHROPIC_API_KEY is unset).
// Never decides part identity or ranking — only explains deterministic matcher output.
const explainBodySchema = z.object({
  query: z.string().trim().min(1).max(120),
  candidateCode: z.string().trim().min(1).max(80),
  matchType: z.enum(['exact', 'equivalent', 'similar']),
  swapChecks: z.array(z.object({ label: z.string(), detail: z.string() })).default([]),
});

searchRouter.post('/explain', async (req: Request, res: Response) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      enabled: false,
      error: 'Optional AI explanations are disabled (ANTHROPIC_API_KEY is not set).',
    });
    return;
  }

  const parsed = explainBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid explain request' });
    return;
  }

  const { query, candidateCode, matchType, swapChecks } = parsed.data;
  const prompt = [
    'You are explaining an industrial spare-part match to a factory maintenance engineer in plain English (max 80 words).',
    'Do NOT change or override the match classification.',
    `Engineer asked for: "${query}"`,
    `Deterministic matcher found: "${candidateCode}" (${matchType}).`,
    swapChecks.length
      ? `Checks to highlight: ${swapChecks.map((c) => `${c.label}: ${c.detail}`).join(' | ')}`
      : 'No swap safety warnings.',
  ].join('\n');

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-haiku-latest',
        max_tokens: 180,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      res.status(502).json({ error: `AI service returned HTTP ${response.status}` });
      return;
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const text = data.content?.find((b) => b.type === 'text')?.text ?? '';
    res.json({ enabled: true, explanation: text });
  } catch {
    res.status(502).json({ error: 'Could not reach optional AI explanation service.' });
  }
});
