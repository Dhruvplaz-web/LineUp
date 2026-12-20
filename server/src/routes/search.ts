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
  swapChecks: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(120),
        detail: z.string().trim().min(1).max(400),
      })
    )
    .max(10)
    .default([]),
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
  const suppliedFacts = [
    query,
    candidateCode,
    matchType,
    ...swapChecks.flatMap((check) => [check.label, check.detail]),
  ].join(' ').toLowerCase();
  const prompt = [
    'Explain this deterministic spare-part match for a factory maintenance engineer.',
    'Write 2-3 concise sentences and no more than 80 words.',
    'Use only the supplied facts below. Do not infer, add, or replace part identity, match classification, compatibility, dimensions, ratings, tolerances, materials, standards, or other technical specifications.',
    'Do not mention specifications unless they are written verbatim in the supplied facts.',
    'If the supplied facts are not enough for a useful explanation, say that the deterministic match should be verified using the supplied checks.',
    '',
    `Engineer asked for: "${query}"`,
    `Deterministic matcher found: "${candidateCode}" (${matchType}).`,
    swapChecks.length
      ? `Supplied checks: ${swapChecks.map((c) => `${c.label}: ${c.detail}`).join(' | ')}`
      : 'Supplied checks: none.',
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 180,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      res.status(502).json({ error: `AI service returned HTTP ${response.status}` });
      return;
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const text = (data.content?.find((b) => b.type === 'text')?.text ?? '').trim();
    if (!text) {
      res.status(502).json({ error: 'AI service returned no explanation.' });
      return;
    }

    const loweredText = text.toLowerCase();
    // Reject hallucinated safety overrides / unsupported standards claims
    const claimsExactOnNonExact =
      matchType !== 'exact' &&
      /\b(exact match|drop[- ]in replacement|safe to fit without verification|no verification needed)\b/.test(loweredText);
    const claimsUnsupportedStandard =
      /\biso\s*\d{3,5}\b/.test(loweredText) && !/\biso\s*\d{3,5}\b/.test(suppliedFacts);
    if (claimsExactOnNonExact || claimsUnsupportedStandard) {
      res.status(502).json({ error: 'AI explanation contradicted deterministic match safety constraints.' });
      return;
    }

    const technicalValues = [
      ...loweredText.matchAll(/\b\d+(?:\.\d+)?\s*(?:mm|cm|inch(?:es)?|in|rpm|kn|kpa|mpa|psi|v|a|w|°c)\b/g),
    ].map((match) => match[0].replace(/\s+/g, ' ').trim());
    const normalizedSuppliedFacts = suppliedFacts.replace(/\s+/g, '');
    const hasUngroundedTechnicalValue = technicalValues.some(
      (value) => !normalizedSuppliedFacts.includes(value.replace(/\s+/g, ''))
    );
    if (hasUngroundedTechnicalValue) {
      res.status(502).json({ error: 'AI explanation contained unsupported technical specifications.' });
      return;
    }

    res.json({ enabled: true, explanation: text });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      res.status(502).json({ error: 'Optional AI explanation service timed out.' });
      return;
    }
    res.status(502).json({ error: 'Could not reach optional AI explanation service.' });
  } finally {
    clearTimeout(timeout);
  }
});
