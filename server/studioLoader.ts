import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface StyleEntry {
  template: string;
  defaults: Record<string, unknown>;
  example: Record<string, unknown>;
  three: boolean;
  dur: number | null;
  required: string[];
}

export interface StudioData {
  mode: string;
  first: string;
  styles: Record<string, StyleEntry>;
  fonts: Record<string, string>;
  gsap: string;
  three: string;
  addons: Record<string, string>;
  prompts: Record<string, string>;
}

export interface SkillMeta {
  id: string;
  name: string;
  category: '3D Scene' | 'Motion Graphics' | 'Data & Maps';
  engine: 'Three.js' | 'GSAP';
  duration: number | null;
  summary: string;
  required: string[];
  defaults: Record<string, unknown>;
  example: Record<string, unknown>;
  prompt: string;
}

const SKILL_DISPLAY: Record<
  string,
  { name: string; category: SkillMeta['category']; summary: string }
> = {
  ps2: {
    name: 'PS2 Retro',
    category: '3D Scene',
    summary: 'Early-2000s wet-ground console street scene with vertex lighting, fog, and CRT HUD.',
  },
  sims: {
    name: 'Life Sim',
    category: '3D Scene',
    summary: 'Isometric room cutaway with animated character, need bars, and floating skill popup.',
  },
  roblox: {
    name: 'Blocky Obby',
    category: '3D Scene',
    summary: 'Bright blocky character parkour scene with obstacle boards, lava floor, and bold captions.',
  },
  anthropic: {
    name: 'Editorial Worlds',
    category: 'Motion Graphics',
    summary: 'Warm typographic film stepping through illustrated world silhouettes with subtle grain.',
  },
  vox: {
    name: 'Vox Explainer',
    category: 'Data & Maps',
    summary: 'Editorial documentary map zoom with highlighted region, route arc, and elevation callout.',
  },
  'low-poly': {
    name: 'Low-Poly Story',
    category: '3D Scene',
    summary: 'Faceted atmospheric station scene with falling snow, warm signposts, and soft story captions.',
  },
  minecraft: {
    name: 'Voxel Build',
    category: '3D Scene',
    summary: 'Block-by-block voxel assembly animation with sunlit shadows and crisp pixel typography.',
  },
  kurzgesagt: {
    name: 'Flat Space Explainer',
    category: 'Motion Graphics',
    summary: 'Deep navy-purple vector planets with one-sided glow halos, rounded tags, and scale facts.',
  },
  'dan-koe': {
    name: 'Branching Canvas',
    category: 'Motion Graphics',
    summary: 'Minimalist high-contrast recursive line tree animation driven by choice depth and seed.',
  },
  'map-route': {
    name: '3D City Route',
    category: 'Data & Maps',
    summary: 'Miniature 3D city block map drawing a glowing route to a pin with ETA and distance.',
  },
  breakdown: {
    name: 'Exploded Breakdown',
    category: '3D Scene',
    summary: 'Clean hardware exploded-view animation separating internal layers with technical callouts.',
  },
  graph: {
    name: 'Minimal Growth Graph',
    category: 'Data & Maps',
    summary: 'Editorial line chart drawing smoothly while a giant tabular counter tracks the tip.',
  },
  'minimalistic-graphics': {
    name: 'Minimal Staircase',
    category: 'Motion Graphics',
    summary: 'Geometric monochrome step progression illustrating compounding momentum over time.',
  },
};

function sanitizePreviewValue(v: unknown): unknown {
  if (typeof v === 'string' && v.length > 300) {
    return '[embedded asset]';
  }
  if (Array.isArray(v)) {
    return v.map(sanitizePreviewValue);
  }
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) {
      out[k] = sanitizePreviewValue(val);
    }
    return out;
  }
  return v;
}

let cachedData: StudioData | null = null;
let cachedSkills: SkillMeta[] | null = null;

export function loadStudioData(): StudioData {
  if (cachedData) return cachedData;
  const studioHtmlPath = path.resolve(__dirname, '..', 'Studio.html');
  const html = fs.readFileSync(studioHtmlPath, 'utf8');
  const marker = 'const D = ';
  const start = html.indexOf(marker);
  if (start === -1) {
    throw new Error('Could not find studio bundle inside Studio.html');
  }
  const jsonStart = start + marker.length;
  const end = html.indexOf(';\n', jsonStart);
  if (end === -1) {
    throw new Error('Could not locate end of studio bundle inside Studio.html');
  }
  cachedData = JSON.parse(html.slice(jsonStart, end)) as StudioData;
  return cachedData;
}

export function getSkillsList(): SkillMeta[] {
  if (cachedSkills) return cachedSkills;
  const data = loadStudioData();
  cachedSkills = Object.entries(data.styles).map(([id, style]) => {
    const info = SKILL_DISPLAY[id] ?? {
      name: id,
      category: 'Motion Graphics' as const,
      summary: `Built-in ${id} vertical animation template.`,
    };
    return {
      id,
      name: info.name,
      category: info.category,
      engine: style.three ? 'Three.js' : 'GSAP',
      duration: style.dur,
      summary: info.summary,
      required: style.required || [],
      defaults: sanitizePreviewValue(style.defaults) as Record<string, unknown>,
      example: sanitizePreviewValue(style.example) as Record<string, unknown>,
      prompt: data.prompts[id] || '',
    };
  });
  return cachedSkills;
}

export function extractTemplateStyleExcerpt(styleId: string): string {
  const data = loadStudioData();
  const entry = data.styles[styleId];
  if (!entry) return '';
  // Keep a concise excerpt of the style CSS/structure so Gemini follows its visual language
  const tpl = entry.template;
  const styleMatch = tpl.match(/<style>[\s\S]*?<\/style>/i);
  const styleBlock = styleMatch ? styleMatch[0].slice(0, 2200) : '';
  const bodyIdx = tpl.indexOf('<script');
  const headAndMarkup = bodyIdx > 0 ? tpl.slice(0, Math.min(bodyIdx, 2800)) : tpl.slice(0, 2000);
  return `${styleBlock}\n${headAndMarkup}`.slice(0, 3200);
}
