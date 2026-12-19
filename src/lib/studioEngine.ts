import type { CustomSkill, SavedProject, StudioBundle } from '../types';

const PROJECTS_KEY = 'animation_studio_projects_v1';
const CUSTOM_SKILLS_KEY = 'animation_studio_custom_skills_v1';

const DURS: Record<string, number | ((spec: Record<string, unknown>) => number)> = {
  ps2: 4.4,
  sims: 4.4,
  roblox: 4.4,
  anthropic: 4.4,
  vox: 4.4,
  'low-poly': 4.8,
  minecraft: 4.0,
  kurzgesagt: 4.0,
  'dan-koe': (s) => 0.3 + (Number(s.depth || 9) - 1) * 0.25 + 0.27 + 1.43,
  'map-route': 4.0,
  breakdown: 4.2,
  graph: 4.0,
  'minimalistic-graphics': (s) => {
    const n = Number(s.steps || 5);
    const st = Math.min(0.5, Math.max(0.3, 1.6 / Math.max(1, n - 1)));
    return 0.42 + st * (n - 2) + 0.58 + 1.6;
  },
};

const CHECKS: Record<string, (s: Record<string, unknown>) => string> = {
  graph: (s) =>
    !Array.isArray(s.values) ||
    s.values.length < 2 ||
    !s.values.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0)
      ? '"values" needs 2 or more numbers, all 0 or above'
      : '',
  'dan-koe': (s) =>
    !Number.isInteger(s.depth) || Number(s.depth) < 6 || Number(s.depth) > 10
      ? '"depth" must be a whole number from 6 to 10'
      : '',
  'minimalistic-graphics': (s) =>
    !Number.isInteger(s.steps) || Number(s.steps) < 3 || Number(s.steps) > 7
      ? '"steps" must be a whole number from 3 to 7'
      : '',
  'map-route': (s) =>
    typeof s.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.accent)
      ? ''
      : '"accent" must be a hex colour like "#2f7cf6"',
};

function prepSpec(style: string, full: Record<string, unknown>): void {
  if (style === 'map-route') {
    const raw = Array.isArray(full.places) ? full.places : [];
    full.places = [...raw, '', '', '', '', ''].slice(0, 5);
  }
}

export function prettyJson(obj: unknown): string {
  return JSON.stringify(obj, null, 2).replace(/\[\s+([^\[\]{}]*?)\s+\]/g, (_m, inner: string) => {
    return '[' + inner.replace(/\s*\n\s*/g, ' ') + ']';
  });
}

function dataUrl(b64: string, mime: string): string {
  return `data:${mime};base64,${b64}`;
}

function buildImportMap(bundle: StudioBundle, usesThree: boolean): string {
  if (!usesThree) return '';
  const imp: Record<string, string> = {
    three: dataUrl(bundle.three, 'text/javascript'),
  };
  for (const [k, v] of Object.entries(bundle.addons)) {
    imp[`three/addons/${k}`] = dataUrl(v, 'text/javascript');
  }
  return `<script type="importmap">${JSON.stringify({ imports: imp })}</script>`;
}

const ERROR_GUARD =
  '<script>addEventListener("error",e=>parent.__frameErr&&parent.__frameErr(e.message+(e.lineno?" (line "+e.lineno+")":"")));addEventListener("unhandledrejection",e=>parent.__frameErr&&parent.__frameErr(String(e.reason&&e.reason.message||e.reason)));</script>';

export function injectErrorGuard(html: string): string {
  if (html.includes('parent.__frameErr')) return html;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${ERROR_GUARD}`);
  }
  return `${ERROR_GUARD}${html}`;
}

export function detectDurationFromHtml(html: string, fallback = 4.5): number {
  const m = html.match(/data-duration=["']([0-9]+(?:\.[0-9]+)?)["']/i);
  if (m) {
    const parsed = Number(m[1]);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 120) return parsed;
  }
  return fallback;
}

export function compileSpecToDoc(
  bundle: StudioBundle,
  styleId: string,
  rawSpec: Record<string, unknown>,
): { html: string; duration: number; note: string } {
  const entry = bundle.styles[styleId];
  if (!entry) {
    throw new Error(`Unknown style "${styleId}". Available: ${Object.keys(bundle.styles).join(', ')}`);
  }

  const spec = { ...rawSpec };
  delete spec.style;

  const missing = entry.required.filter(
    (k) => spec[k] === undefined || spec[k] === null || spec[k] === '',
  );
  if (missing.length > 0) {
    throw new Error(`The JSON for "${styleId}" needs: ${missing.join(', ')}`);
  }

  const unknown = Object.keys(spec).filter(
    (k) => !(k in entry.defaults) && !['hold', 'out', 'template'].includes(k),
  );
  const full: Record<string, unknown> = { ...entry.defaults, ...spec };
  prepSpec(styleId, full);

  const checker = CHECKS[styleId];
  if (checker) {
    const bad = checker(full);
    if (bad) throw new Error(`The JSON for "${styleId}": ${bad}`);
  }

  const durEntry = DURS[styleId];
  const baseDur = typeof durEntry === 'function' ? durEntry(full) : (durEntry ?? 4.0);
  const duration = Math.max(0.5, baseDur + Number(full.hold || 0));

  let h = entry.template;
  h = h.replace(/<script type="importmap">[\s\S]*?<\/script>/, () =>
    buildImportMap(bundle, entry.three),
  );
  h = h.replace(/fonts\/([A-Za-z0-9._-]+\.woff2)/g, (m, f: string) =>
    bundle.fonts[f] ? dataUrl(bundle.fonts[f], 'font/woff2') : m,
  );
  h = h
    .split('<script src="vendor/gsap.min.js"></script>')
    .join(`<script>${bundle.gsap.replace(/<\/script/gi, '<\\/script')}</script>`);
  h = h.split('__DURATION__').join(duration.toFixed(3));
  h = h.split('__SPEC__').join(JSON.stringify(full).replace(/<\//g, '<\\/'));

  const note =
    unknown.length > 0
      ? `Ignored unused fields: ${unknown.join(', ')}`
      : '';

  return { html: injectErrorGuard(h), duration, note };
}

export function loadSavedProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjects(projects: SavedProject[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects.slice(0, 40)));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function loadCustomSkills(): CustomSkill[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SKILLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomSkills(skills: CustomSkill[]): void {
  try {
    localStorage.setItem(CUSTOM_SKILLS_KEY, JSON.stringify(skills.slice(0, 40)));
  } catch {
    // Ignore storage quota issues cleanly
  }
}
