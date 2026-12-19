import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  extractTemplateStyleExcerpt,
  getSkillsList,
  loadStudioData,
} from './server/studioLoader.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Model response did not contain valid JSON.');
  }
}

function extractHtmlDocument(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:html)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  if (candidate.toLowerCase().includes('<html') || candidate.toLowerCase().includes('<!doctype')) {
    return candidate;
  }
  const idx = candidate.toLowerCase().indexOf('<!doctype');
  if (idx !== -1) return candidate.slice(idx);
  const hIdx = candidate.toLowerCase().indexOf('<html');
  if (hIdx !== -1) return candidate.slice(hIdx);
  throw new Error('Model response did not contain a complete HTML animation document.');
}

async function callGeminiWithRetry(
  params: Parameters<typeof ai.interactions.create>[0],
  attempts = 2,
) {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await ai.interactions.create(params);
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const retryable = msg.includes('503') || msg.includes('500') || msg.includes('timeout') || msg.includes('UNAVAILABLE');
      if (!retryable || i === attempts - 1) throw err;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw lastErr;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.get('/api/skills', (_req, res) => {
  try {
    const skills = getSkillsList();
    res.json({ skills });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load skills' });
  }
});

app.get('/api/bundle', (_req, res) => {
  try {
    const data = loadStudioData();
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.json({
      mode: data.mode,
      first: data.first,
      styles: data.styles,
      fonts: data.fonts,
      gsap: data.gsap,
      three: data.three,
      addons: data.addons,
      prompts: data.prompts,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load rendering bundle' });
  }
});

interface GenerateRequestBody {
  prompt?: string;
  style?: string;
  mode?: 'spec' | 'code';
  duration?: number;
  customSkill?: {
    name?: string;
    instructions?: string;
  };
}

app.post('/api/generate', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not configured. Check your Settings > Secrets panel.',
    });
  }

  const body = (req.body || {}) as GenerateRequestBody;
  const userPrompt = String(body.prompt || '').trim();
  if (!userPrompt) {
    return res.status(400).json({ error: 'Please describe the video animation you want to create.' });
  }
  if (userPrompt.length > 4000) {
    return res.status(400).json({ error: 'Prompt is too long (max 4,000 characters).' });
  }

  const mode = body.mode === 'code' ? 'code' : 'spec';
  const requestedStyle = String(body.style || 'auto').trim();
  const requestedDuration = Math.min(20, Math.max(2, Number(body.duration) || 4.5));
  const customSkillInstructions = body.customSkill?.instructions?.trim() || '';
  const customSkillName = body.customSkill?.name?.trim() || 'Custom Skill';

  try {
    const skills = getSkillsList();
    const skillIds = skills.map((s) => s.id);

    // Resolve style when user leaves it on "auto"
    let targetStyle = requestedStyle;
    if (!customSkillInstructions && (targetStyle === 'auto' || !skillIds.includes(targetStyle))) {
      if (mode === 'spec') {
        const pickerSummary = skills
          .map((s) => `- ${s.id}: ${s.summary} (required: ${s.required.join(', ') || 'none'})`)
          .join('\n');
        const pickRes = await callGeminiWithRetry({
          model: 'gemini-helium',
          system_instruction:
            'Choose the single best animation style ID for the user request. Respond with JSON {"style": "<id>"}.',
          input: `Available styles:\n${pickerSummary}\n\nUser request:\n${userPrompt}`,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                style: { type: 'string', enum: skillIds },
              },
              required: ['style'],
            },
          },
          store: false,
        });
        const picked = extractJsonObject(pickRes.output_text || '{}');
        targetStyle = skillIds.includes(String(picked.style)) ? String(picked.style) : 'kurzgesagt';
      } else {
        targetStyle = 'kurzgesagt';
      }
    }

    if (mode === 'spec' && !customSkillInstructions) {
      const studioData = loadStudioData();
      const skillPrompt = studioData.prompts[targetStyle];
      const skillMeta = skills.find((s) => s.id === targetStyle);

      const sysInstruction = [
        skillPrompt,
        '',
        'IMPORTANT OUTPUT OVERRIDE:',
        `- Always respond with ONLY ONE valid JSON object (no markdown commentary, no follow-up questions).`,
        `- Start the JSON with "style": "${targetStyle}".`,
        `- Even if the user writes in Bengali or another language, keep the exact field names and return clean, punchy, on-screen copy matching the user's language (English or Bengali where natural; for short numeric/label slots keep them concise so they fit the 1080x1920 layout).`,
        `- Allowed fields and default shapes for "${targetStyle}": ${JSON.stringify(skillMeta?.defaults || {})}`,
        `- Required fields: ${JSON.stringify(skillMeta?.required || [])}`,
        `- Working example: ${JSON.stringify(skillMeta?.example || {})}`,
        `- If the user does not give exact numbers for a graph or map route, choose realistic, illustrative placeholder numbers so the animation runs cleanly.`,
      ].join('\n');

      const interaction = await callGeminiWithRetry({
        model: 'gemini-helium',
        system_instruction: sysInstruction,
        input: userPrompt,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
        store: false,
      });

      const spec = extractJsonObject(interaction.output_text || '{}');
      spec.style = targetStyle;

      return res.json({
        mode: 'spec',
        style: targetStyle,
        spec,
        duration: skillMeta?.duration ?? requestedDuration,
        summary: `Generated ${skillMeta?.name || targetStyle} spec from prompt.`,
      });
    }

    // CODE MODE: Write a complete standalone 1080x1920 animated HTML document using the skill instructions
    const studioData = loadStudioData();
    const skillRef = customSkillInstructions
      ? `CUSTOM UPLOADED SKILL: "${customSkillName}"\n\n${customSkillInstructions.slice(0, 14000)}`
      : `${studioData.prompts[targetStyle] || ''}\n\nSTYLE TEMPLATE EXCERPT:\n${extractTemplateStyleExcerpt(targetStyle)}`;

    const codeSystemInstruction = `You are an expert creative-coding video engineer who builds deterministic, 1080x1920 vertical animated videos in a single self-contained HTML file.

Follow the user's animation skill guide closely for aesthetic palette, typography, motion feel, layout proportions, and visual storytelling:

${skillRef}

STRICT TECHNICAL CONTRACT (CRITICAL — the preview player and video exporter rely on this):
1. Return ONLY a complete, valid HTML document starting with <!doctype html> and ending with </html>. No markdown explanations outside the HTML.
2. Viewport MUST be exactly 1080x1920:
   html, body, #root { margin: 0; padding: 0; width: 1080px; height: 1920px; overflow: hidden; }
   Give #root attributes: id="root" data-composition-id="main" data-start="0" data-duration="${requestedDuration.toFixed(1)}" data-fps="30" data-width="1080" data-height="1920"
3. Pure HTML + CSS + Canvas 2D and/or SVG + vanilla JS ONLY. Do NOT use external CDNs, external images, external fonts, fetch(), importmap, or <script src="...">. Everything must work 100% offline inside an iframe srcdoc.
   - Note: If the user asks for Bengali text, use a clean system fallback stack: 'Noto Sans Bengali', 'Hind Siliguri', system-ui, sans-serif.
4. DETERMINISTIC TIMELINE HOOK (MANDATORY):
   Implement a pure render(t) function where t is elapsed seconds in [0, ${requestedDuration.toFixed(1)}] and EVERY visual element is computed directly from t (no cumulative drift, no random calls inside render(t) without seeded PRNG).
   Wire BOTH of these exact listeners so scrubbing and frame-by-frame WebM video export work perfectly:
   - window.addEventListener('hf-seek', (e) => { render(Math.max(0, Math.min(${requestedDuration.toFixed(1)}, Number(e.detail?.time ?? 0)))); });
   - On initial load call render(0). Also keep a requestAnimationFrame loop only if parent doesn't seek; actually the studio player ALWAYS dispatches 'hf-seek' on every tick, so render(0) on load + listening to 'hf-seek' guarantees crisp deterministic playback!
5. PREFER <canvas id="stage" width="1080" height="1920"> for the primary animated visual scene (with crisp vector drawing, particles, lighting, gradients, procedural textures, typography, easing curves, motion choreography, and subtle film grain/polish) so that frame-by-frame WebM video recording captures 100% of the visual animation AND text!
6. Make it genuinely cinematic and complete:
   - Clear 3-act micro-arc across ${requestedDuration.toFixed(1)}s: energetic intro (0–25%), core story/visual payoff (25–78%), confident hold/landing (78–100%).
   - Use rich, smooth easing (cubic/back/spring), intentional typography, strong contrast, balanced 9:16 vertical composition, and zero overlapping/clipped text.
   - No placeholder boxes or debug overlays.`;

    const interaction = await callGeminiWithRetry({
      model: 'gemini-helium',
      system_instruction: codeSystemInstruction,
      input: `Create a ${requestedDuration.toFixed(1)}-second 1080x1920 coded video animation for:\n\n${userPrompt}`,
      generation_config: { thinking_level: 'medium' },
      store: false,
    });

    const html = extractHtmlDocument(interaction.output_text || '');
    return res.json({
      mode: 'code',
      style: customSkillInstructions ? `custom:${customSkillName}` : targetStyle,
      html,
      duration: requestedDuration,
      summary: customSkillInstructions
        ? `Generated custom coded video using skill "${customSkillName}".`
        : `Generated custom coded video in ${targetStyle} style.`,
    });
  } catch (err) {
    console.error('[api/generate] error:', err);
    const msg = err instanceof Error ? err.message : 'Generation failed';
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
      return res.status(403).json({
        error: 'The Gemini API key was rejected. Please verify your key in Settings > Secrets.',
      });
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      return res.status(429).json({
        error: 'API quota reached. Please check your billing-enabled key in Settings > Secrets or retry shortly.',
      });
    }
    return res.status(500).json({ error: msg });
  }
});

// Serve frontend (Vite middleware in dev, dist/ in prod)
async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === 'GET' || req.method === 'HEAD') {
        const indexPath = path.join(distDir, 'index.html');
        if (fs.existsSync(indexPath)) return res.sendFile(indexPath);
      }
      next();
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Animation Studio server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
