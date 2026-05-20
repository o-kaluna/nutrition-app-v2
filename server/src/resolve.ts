import type { RequestHandler } from 'express';

import catalog from './catalog.json';

// ─── Request / response contract ──────────────────────────────────────────────

interface ResolveBody {
  segment: string;
}

export interface ResolveResult {
  foodId: string | null;
  alias?: string;
}

// ─── Narrow AI prompt ─────────────────────────────────────────────────────────

function buildPrompt(segment: string): string {
  const lines = catalog.map((f) => `${f.id}: ${f.name}`).join('\n');
  return (
    `Identify the food item in this input: "${segment}"\n` +
    `Match it to exactly ONE item from the catalog below by numeric ID.\n` +
    `If there is no reasonable match, use null.\n` +
    `Catalog:\n${lines}\n\n` +
    `Reply with ONLY valid JSON, no markdown, no explanation:\n` +
    `{"foodId":"<id>","alias":"<normalised_food_term_from_input>"} or {"foodId":null}`
  );
}

// ─── Route handler ─────────────────────────────────────────────────────────────
// POST /api/food/resolve
// Body: { segment: string }
// Response: ResolveResult — never leaks key material or raw provider errors.

export const resolveHandler: RequestHandler = async (req, res): Promise<void> => {
  const body = req.body as Partial<ResolveBody>;
  const segment = (body.segment ?? '').trim();

  if (!segment || segment.length < 2 || segment.length > 300) {
    res.status(400).json({ error: 'segment must be 2–300 characters' });
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    // Key not configured — fail soft, caller treats this as unresolved
    res.json({ foodId: null });
    return;
  }

  try {
    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(8_000),
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: buildPrompt(segment) }],
        max_tokens: 60,
        temperature: 0,
      }),
    });

    if (!openaiRes.ok) {
      res.json({ foodId: null });
      return;
    }

    const data = (await openaiRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = (data.choices?.[0]?.message?.content ?? '').trim();

    let parsed: { foodId: string | null; alias?: string };
    try {
      parsed = JSON.parse(text) as typeof parsed;
    } catch {
      res.json({ foodId: null });
      return;
    }

    if (!parsed.foodId) {
      res.json({ foodId: null });
      return;
    }

    // Validate: ID must exist in our catalog — reject hallucinated IDs
    const match = catalog.find((f) => f.id === parsed.foodId);
    if (!match) {
      res.json({ foodId: null });
      return;
    }

    const alias = (parsed.alias ?? '').toLowerCase().trim();
    if (alias.length < 2) {
      res.json({ foodId: null });
      return;
    }

    const result: ResolveResult = { foodId: parsed.foodId, alias };
    res.json(result);
  } catch {
    // Network error, timeout, unexpected error — never expose to client
    res.json({ foodId: null });
  }
};
