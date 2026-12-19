import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clapperboard,
  Play,
  RotateCcw,
  Copy,
  Check,
  Upload,
  Loader2,
  Code2,
  SlidersHorizontal,
  Wand2,
} from 'lucide-react';
import type {
  AppTab,
  CustomSkill,
  GenerateMode,
  LeftMode,
  SavedProject,
  SkillMeta,
  StudioBundle,
} from './types';
import {
  compileSpecToDoc,
  detectDurationFromHtml,
  injectErrorGuard,
  loadCustomSkills,
  loadSavedProjects,
  prettyJson,
  saveCustomSkills,
  saveProjects,
} from './lib/studioEngine';
import { parseSkillFile } from './lib/skillZipParser';
import { downloadHtmlFile } from './lib/videoExporter';
import { StudioStage, type StudioStageHandle } from './components/StudioStage';
import { SkillsView } from './components/SkillsView';
import { ExportsView } from './components/ExportsView';

const STARTER_PROMPTS = [
  {
    label: 'Bangladesh GDP growth',
    prompt: 'Create a clean animated line chart showing Bangladesh tech exports growing from $0.4B to $2.1B across 2020 to 2026.',
    style: 'graph',
    mode: 'spec' as GenerateMode,
  },
  {
    label: 'Dhaka sunset reel',
    prompt: 'Create a serene 1080x1920 animated sunset over Dhaka skyline with glowing boats on the Buriganga river and warm poetic Bangla + English captions.',
    style: 'anthropic',
    mode: 'code' as GenerateMode,
  },
  {
    label: 'Solar system scale',
    prompt: 'Show a Kurzgesagt-style space animation comparing the size of Earth, Jupiter, and the Sun with glowing halo planets and punchy captions.',
    style: 'kurzgesagt',
    mode: 'code' as GenerateMode,
  },
  {
    label: 'Phone exploded view',
    prompt: 'Exploded hardware breakdown of wireless earbuds showing driver, battery, ANC chip, and matte case.',
    style: 'breakdown',
    mode: 'spec' as GenerateMode,
  },
];

export function App() {
  const [tab, setTab] = useState<AppTab>('studio');
  const [leftMode, setLeftMode] = useState<LeftMode>('prompt');
  const [generateMode, setGenerateMode] = useState<GenerateMode>('code');

  const [skills, setSkills] = useState<SkillMeta[]>([]);
  const [bundle, setBundle] = useState<StudioBundle | null>(null);
  const [loadingStudio, setLoadingStudio] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [customSkills, setCustomSkills] = useState<CustomSkill[]>(() => loadCustomSkills());
  const [projects, setProjects] = useState<SavedProject[]>(() => loadSavedProjects());

  // Selected style: "auto", a built-in skill ID, or "custom:<customSkillId>"
  const [selectedStyle, setSelectedStyle] = useState<string>('graph');
  const [promptText, setPromptText] = useState<string>('');
  const [durationInput, setDurationInput] = useState<number>(5);

  const [specEditor, setSpecEditor] = useState<string>('');
  const [codeEditor, setCodeEditor] = useState<string>('');
  const [activeDoc, setActiveDoc] = useState<string>('');
  const [activeDuration, setActiveDuration] = useState<number>(4.0);
  const [activeTitle, setActiveTitle] = useState<string>('Animation Studio');

  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [statusError, setStatusError] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const stageRef = useRef<StudioStageHandle | null>(null);
  const quickZipInputRef = useRef<HTMLInputElement | null>(null);

  // Persist local projects and uploaded skills
  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveCustomSkills(customSkills);
  }, [customSkills]);

  // Load studio skill metadata and rendering bundle from server
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        setLoadingStudio(true);
        const [skillsRes, bundleRes] = await Promise.all([
          fetch('/api/skills'),
          fetch('/api/bundle'),
        ]);
        if (!skillsRes.ok) throw new Error('Failed to load skill library');
        if (!bundleRes.ok) throw new Error('Failed to load animation engine bundle');
        const skillsJson = (await skillsRes.json()) as { skills: SkillMeta[] };
        const bundleJson = (await bundleRes.json()) as StudioBundle;
        if (cancelled) return;

        setSkills(skillsJson.skills);
        setBundle(bundleJson);

        const initialStyle = bundleJson.first || 'graph';
        setSelectedStyle(initialStyle);
        const example = bundleJson.styles[initialStyle]?.example || {};
        const pretty = prettyJson({ style: initialStyle, ...example });
        setSpecEditor(pretty);

        const compiled = compileSpecToDoc(bundleJson, initialStyle, example);
        setActiveDoc(compiled.html);
        setCodeEditor(compiled.html);
        setActiveDuration(compiled.duration);
        setActiveTitle(initialStyle);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to initialize studio.');
        }
      } finally {
        if (!cancelled) setLoadingStudio(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadStyleExample = useCallback(
    (styleId: string) => {
      if (!bundle || !bundle.styles[styleId]) return;
      const example = bundle.styles[styleId].example || {};
      const pretty = prettyJson({ style: styleId, ...example });
      setSpecEditor(pretty);
      setStatusError('');
      try {
        const compiled = compileSpecToDoc(bundle, styleId, example);
        setActiveDoc(compiled.html);
        setCodeEditor(compiled.html);
        setActiveDuration(compiled.duration);
        setActiveTitle(skills.find((s) => s.id === styleId)?.name || styleId);
        setStatusNote(compiled.note);
      } catch (err) {
        setStatusError(err instanceof Error ? err.message : 'Could not run style example.');
      }
    },
    [bundle, skills],
  );

  const handleStyleChange = (nextStyle: string) => {
    setSelectedStyle(nextStyle);
    setStatusError('');
    setStatusNote('');
    if (nextStyle.startsWith('custom:')) {
      setGenerateMode('code');
      return;
    }
    if (nextStyle !== 'auto' && bundle?.styles[nextStyle]) {
      loadStyleExample(nextStyle);
    }
  };

  const handleRunSpec = useCallback(() => {
    if (!bundle) return;
    setStatusError('');
    setStatusNote('');
    try {
      const parsed = JSON.parse(specEditor) as Record<string, unknown>;
      const target =
        typeof parsed.style === 'string' && bundle.styles[parsed.style]
          ? parsed.style
          : selectedStyle;
      if (!bundle.styles[target]) {
        throw new Error('Select a built-in style or include a valid "style" field in the JSON.');
      }
      if (target !== selectedStyle) setSelectedStyle(target);
      const compiled = compileSpecToDoc(bundle, target, parsed);
      setActiveDoc(compiled.html);
      setCodeEditor(compiled.html);
      setActiveDuration(compiled.duration);
      setActiveTitle(skills.find((s) => s.id === target)?.name || target);
      setStatusNote(compiled.note || 'Updated preview from JSON spec.');
    } catch (err) {
      setStatusError(
        err instanceof SyntaxError ? `Invalid JSON: ${err.message}` : err instanceof Error ? err.message : 'Failed to run spec.',
      );
    }
  }, [bundle, selectedStyle, skills, specEditor]);

  const handleRunCode = useCallback(() => {
    setStatusError('');
    setStatusNote('');
    const trimmed = codeEditor.trim();
    if (!trimmed) {
      setStatusError('Code editor is empty.');
      return;
    }
    const dur = detectDurationFromHtml(trimmed, durationInput);
    setActiveDoc(injectErrorGuard(trimmed));
    setActiveDuration(dur);
    setStatusNote(`Running custom code (${dur.toFixed(1)} s).`);
  }, [codeEditor, durationInput]);

  const handleGenerate = async () => {
    const trimmed = promptText.trim();
    if (!trimmed) {
      setStatusError('Write a prompt describing the video you want to generate.');
      return;
    }
    setGenerating(true);
    setStatusError('');
    setStatusNote('');

    const isCustom = selectedStyle.startsWith('custom:');
    const customSkillObj = isCustom
      ? customSkills.find((c) => `custom:${c.id}` === selectedStyle)
      : undefined;

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          style: isCustom ? 'custom' : selectedStyle,
          mode: isCustom ? 'code' : generateMode,
          duration: durationInput,
          customSkill: customSkillObj
            ? { name: customSkillObj.name, instructions: customSkillObj.instructions }
            : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Generation failed.');
      }

      const shortTitle = trimmed.slice(0, 46).trim() || 'Generated Animation';

      if (data.mode === 'spec' && data.spec && bundle) {
        const styleId = String(data.style || 'kurzgesagt');
        setSelectedStyle(styleId);
        const pretty = prettyJson(data.spec);
        setSpecEditor(pretty);
        const compiled = compileSpecToDoc(bundle, styleId, data.spec as Record<string, unknown>);
        setActiveDoc(compiled.html);
        setCodeEditor(compiled.html);
        setActiveDuration(compiled.duration);
        setActiveTitle(shortTitle);
        setStatusNote(compiled.note || `Built ${styleId} animation from your prompt.`);

        const styleName = skills.find((s) => s.id === styleId)?.name || styleId;
        setProjects((prev) => [
          {
            id: `proj-${Date.now()}`,
            title: shortTitle,
            prompt: trimmed,
            styleId,
            styleName,
            mode: 'spec',
            duration: compiled.duration,
            specJson: pretty,
            htmlDoc: compiled.html,
            createdAt: Date.now(),
          },
          ...prev,
        ]);
      } else if (data.mode === 'code' && typeof data.html === 'string') {
        const dur = detectDurationFromHtml(data.html, Number(data.duration) || durationInput);
        const guarded = injectErrorGuard(data.html);
        setCodeEditor(data.html);
        setActiveDoc(guarded);
        setActiveDuration(dur);
        setActiveTitle(shortTitle);
        setStatusNote(data.summary || `Generated ${dur.toFixed(1)} s coded animation.`);

        const styleName = customSkillObj
          ? customSkillObj.name
          : skills.find((s) => s.id === data.style)?.name || String(data.style || 'Custom');
        setProjects((prev) => [
          {
            id: `proj-${Date.now()}`,
            title: shortTitle,
            prompt: trimmed,
            styleId: customSkillObj ? `custom:${customSkillObj.id}` : String(data.style || 'custom'),
            styleName,
            mode: 'code',
            duration: dur,
            htmlDoc: data.html,
            createdAt: Date.now(),
          },
          ...prev,
        ]);
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Unable to generate animation.');
    } finally {
      setGenerating(false);
    }
  };

  const handleQuickZipUpload = async (file: File | null) => {
    if (!file) return;
    setStatusError('');
    setStatusNote('');
    try {
      const parsed = await parseSkillFile(file);
      setCustomSkills((prev) => [...parsed, ...prev]);
      const first = parsed[0];
      setSelectedStyle(`custom:${first.id}`);
      setGenerateMode('code');
      setStatusNote(
        `Loaded ${parsed.length} skill${parsed.length === 1 ? '' : 's'} from ${file.name}. Active: ${first.name}`,
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to read skill file.');
    } finally {
      if (quickZipInputRef.current) quickZipInputRef.current.value = '';
    }
  };

  const handleCopySkillPrompt = async () => {
    let text = '';
    if (selectedStyle.startsWith('custom:')) {
      text = customSkills.find((c) => `custom:${c.id}` === selectedStyle)?.instructions || '';
    } else if (bundle?.prompts[selectedStyle]) {
      text = bundle.prompts[selectedStyle];
    }
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      setStatusError('Clipboard permission denied.');
    }
  };

  const activeCustomSkill = selectedStyle.startsWith('custom:')
    ? customSkills.find((c) => `custom:${c.id}` === selectedStyle)
    : undefined;

  const activeSkillMeta = skills.find((s) => s.id === selectedStyle);

  if (loadingStudio) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#0E0F12] text-[#F1F3F5]">
        <Loader2 className="h-7 w-7 animate-spin text-[#E85D3F]" />
        <p className="mt-3 font-display text-sm text-[#9299A6]">Loading Animation Studio...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#0E0F12] px-6 text-center">
        <p className="font-display text-lg font-semibold text-[#F1F3F5]">Could not load studio</p>
        <p className="mt-2 max-w-md text-sm text-[#FCA5A5]">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0E0F12] text-[#F1F3F5]">
      {/* Top Bar Contract: 1-line Brand — Clean Text Nav — 1 Primary Action */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-[#262932] bg-[#15171C] px-5">
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            setTab('studio');
          }}
          className="font-display whitespace-nowrap shrink-0 text-lg font-semibold tracking-tight text-[#F1F3F5]"
        >
          Animation Studio
        </a>

        <nav className="flex items-center gap-6 text-sm font-medium">
          {(
            [
              { id: 'studio', label: 'Studio' },
              { id: 'skills', label: 'Skills' },
              { id: 'exports', label: 'Saved' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1 transition-colors ${
                  active ? 'text-[#F1F3F5]' : 'text-[#9299A6] hover:text-[#F1F3F5]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#E85D3F]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            disabled={exporting || !activeDoc}
            onClick={() => {
              if (tab !== 'studio') setTab('studio');
              setTimeout(() => stageRef.current?.exportVideo(), 30);
            }}
            className="cursor-pointer whitespace-nowrap shrink-0 rounded-lg bg-[#E85D3F] px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#F26C4F] disabled:opacity-50"
          >
            {exporting ? `Exporting ${Math.round(exportPct * 100)}%` : 'Export Video'}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {tab === 'studio' && (
          <div className="flex h-full flex-col lg:flex-row">
            {/* Left Editing Rail */}
            <aside className="flex max-h-[48vh] w-full shrink-0 flex-col border-b border-[#262932] bg-[#15171C] lg:max-h-none lg:w-[410px] lg:border-r lg:border-b-0">
              {/* Mode Segmented Tabs */}
              <div className="flex shrink-0 items-center gap-1 border-b border-[#262932] p-2.5">
                {(
                  [
                    { id: 'prompt', label: 'Prompt', icon: Wand2 },
                    { id: 'code', label: 'Code', icon: Code2 },
                    { id: 'spec', label: 'Spec JSON', icon: SlidersHorizontal },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = leftMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLeftMode(m.id)}
                      className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#1C1F26] text-[#F1F3F5]'
                          : 'text-[#9299A6] hover:text-[#F1F3F5]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Active Skill Selector Row */}
              <div className="shrink-0 space-y-2 border-b border-[#262932] px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="skill-select" className="text-xs font-medium text-[#9299A6]">
                    Skill Style
                  </label>
                  <input
                    ref={quickZipInputRef}
                    type="file"
                    accept=".zip,.md,.markdown,.txt,.json,.yaml,.yml,.prompt"
                    className="hidden"
                    onChange={(e) => handleQuickZipUpload(e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    onClick={() => quickZipInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-xs font-medium text-[#E85D3F] transition-opacity hover:opacity-85"
                  >
                    <Upload className="h-3 w-3" />
                    Load .zip / .md skill
                  </button>
                </div>

                <select
                  id="skill-select"
                  value={selectedStyle}
                  onChange={(e) => handleStyleChange(e.target.value)}
                  className="w-full rounded-lg border border-[#262932] bg-[#0E0F12] px-3 py-2 text-sm text-[#F1F3F5] outline-none focus:border-[#E85D3F]"
                >
                  <option value="auto">Auto-pick best skill</option>
                  {customSkills.length > 0 && (
                    <optgroup label="Uploaded Skills">
                      {customSkills.map((cs) => (
                        <option key={cs.id} value={`custom:${cs.id}`}>
                          {cs.name} ({cs.sourceFile})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Built-in Studio Skills">
                    {skills.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {s.category}
                      </option>
                    ))}
                  </optgroup>
                </select>

                <p className="text-xs text-[#9299A6] tabular-nums">
                  {activeCustomSkill
                    ? `Uploaded · ${activeCustomSkill.path}`
                    : activeSkillMeta
                      ? `${activeSkillMeta.engine} · 1080×1920 · ${activeSkillMeta.duration ? `${activeSkillMeta.duration.toFixed(1)} s` : 'Dynamic'}`
                      : '1080×1920 · 30 fps · Vertical reel'}
                </p>
              </div>

              {/* Tab Panel Body */}
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto studio-scroll p-4">
                {leftMode === 'prompt' && (
                  <div className="flex flex-1 flex-col gap-4">
                    <div>
                      <label htmlFor="prompt-input" className="block text-xs font-medium text-[#9299A6]">
                        Describe your video (English or বাংলা)
                      </label>
                      <textarea
                        id="prompt-input"
                        value={promptText}
                        onChange={(e) => setPromptText(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                            e.preventDefault();
                            handleGenerate();
                          }
                        }}
                        placeholder="e.g. Build a 5-second Kurzgesagt-style video explaining why the sky turns crimson at sunset, with glowing atmospheric layers and smooth captions."
                        className="mt-1.5 min-h-[140px] w-full resize-y rounded-lg border border-[#262932] bg-[#0E0F12] p-3 text-sm leading-relaxed text-[#F1F3F5] placeholder-[#5F6673] outline-none focus:border-[#E85D3F]"
                      />
                    </div>

                    {/* Generation Target & Duration */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className="block text-xs font-medium text-[#9299A6]">Output Type</span>
                        <div className="mt-1.5 flex rounded-lg border border-[#262932] bg-[#0E0F12] p-0.5">
                          <button
                            type="button"
                            onClick={() => setGenerateMode('code')}
                            className={`flex-1 cursor-pointer whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                              generateMode === 'code'
                                ? 'bg-[#1C1F26] text-[#F1F3F5]'
                                : 'text-[#9299A6] hover:text-[#F1F3F5]'
                            }`}
                          >
                            Full Code
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(activeCustomSkill)}
                            onClick={() => setGenerateMode('spec')}
                            className={`flex-1 cursor-pointer whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                              generateMode === 'spec' && !activeCustomSkill
                                ? 'bg-[#1C1F26] text-[#F1F3F5]'
                                : 'text-[#9299A6] hover:text-[#F1F3F5]'
                            }`}
                          >
                            Skill Spec
                          </button>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="duration-select" className="block text-xs font-medium text-[#9299A6]">
                          Duration
                        </label>
                        <select
                          id="duration-select"
                          value={durationInput}
                          onChange={(e) => setDurationInput(Number(e.target.value))}
                          className="mt-1.5 w-full rounded-lg border border-[#262932] bg-[#0E0F12] px-2.5 py-1.5 text-xs text-[#F1F3F5] outline-none focus:border-[#E85D3F] tabular-nums"
                        >
                          <option value={3}>3.0 seconds</option>
                          <option value={4}>4.0 seconds</option>
                          <option value={5}>5.0 seconds</option>
                          <option value={6}>6.0 seconds</option>
                          <option value={8}>8.0 seconds</option>
                          <option value={10}>10.0 seconds</option>
                        </select>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-[#7E8594]">
                      {activeCustomSkill
                        ? `Full Code mode writes a standalone 1080×1920 animated canvas following "${activeCustomSkill.name}" instructions.`
                        : generateMode === 'code'
                          ? 'Writes fresh HTML + Canvas + JS animation code guided by the selected skill and supports direct WebM export.'
                          : 'Generates a structured JSON spec for the built-in 3D / GSAP template engine.'}
                    </p>

                    <button
                      type="button"
                      onClick={handleGenerate}
                      disabled={generating}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#E85D3F] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#F26C4F] disabled:opacity-60"
                    >
                      {generating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Generating Video Code...
                        </>
                      ) : (
                        <>
                          <Clapperboard className="h-4 w-4" />
                          Generate Video
                        </>
                      )}
                    </button>

                    {/* Quick Starter Prompts */}
                    <div className="border-t border-[#262932] pt-3">
                      <p className="text-xs font-medium text-[#9299A6]">Quick ideas</p>
                      <div className="mt-2 flex flex-col gap-1.5">
                        {STARTER_PROMPTS.map((sp) => (
                          <button
                            key={sp.label}
                            type="button"
                            onClick={() => {
                              setPromptText(sp.prompt);
                              setSelectedStyle(sp.style);
                              setGenerateMode(sp.mode);
                              if (sp.mode === 'spec' && bundle?.styles[sp.style]) {
                                loadStyleExample(sp.style);
                              }
                            }}
                            className="cursor-pointer rounded-lg border border-[#262932] bg-[#0E0F12]/60 px-3 py-2 text-left text-xs text-[#CBD2DC] transition-colors hover:border-[#3A3F4D] hover:text-white"
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {leftMode === 'code' && (
                  <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#9299A6]">
                        Live HTML / Canvas / JS Code
                      </span>
                      <span className="font-mono text-[11px] text-[#7E8594] tabular-nums">
                        {codeEditor.length.toLocaleString()} chars
                      </span>
                    </div>
                    <textarea
                      value={codeEditor}
                      spellCheck={false}
                      onChange={(e) => setCodeEditor(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          e.preventDefault();
                          handleRunCode();
                        }
                      }}
                      className="min-h-[260px] flex-1 resize-none rounded-lg border border-[#262932] bg-[#0E0F12] p-3 font-mono text-xs leading-relaxed text-[#E2E8F0] outline-none focus:border-[#E85D3F]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRunCode}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#E85D3F] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#F26C4F]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Run Code
                      </button>
                      <button
                        type="button"
                        onClick={() => setCodeEditor(activeDoc)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#262932] px-3 py-2 text-xs font-medium text-[#CBD2DC] transition-colors hover:bg-[#1C1F26]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Revert
                      </button>
                    </div>
                  </div>
                )}

                {leftMode === 'spec' && (
                  <div className="flex min-h-0 flex-1 flex-col gap-3">
                    <span className="text-xs font-medium text-[#9299A6]">
                      Style Spec JSON (for built-in templates)
                    </span>
                    <textarea
                      value={specEditor}
                      spellCheck={false}
                      onChange={(e) => setSpecEditor(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          e.preventDefault();
                          handleRunSpec();
                        }
                      }}
                      className="min-h-[260px] flex-1 resize-none rounded-lg border border-[#262932] bg-[#0E0F12] p-3 font-mono text-xs leading-relaxed text-[#E2E8F0] outline-none focus:border-[#E85D3F]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRunSpec}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#E85D3F] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#F26C4F]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Run Spec
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!selectedStyle.startsWith('custom:') && selectedStyle !== 'auto') {
                            loadStyleExample(selectedStyle);
                          }
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#262932] px-3 py-2 text-xs font-medium text-[#CBD2DC] transition-colors hover:bg-[#1C1F26]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Example
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Status & Error Area */}
                {(statusError || statusNote) && (
                  <div
                    role={statusError ? 'alert' : 'status'}
                    className={`mt-3 shrink-0 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                      statusError
                        ? 'border-[#7F1D1D] bg-[#1F1112] text-[#FCA5A5]'
                        : 'border-[#262932] bg-[#0E0F12] text-[#CBD2DC]'
                    }`}
                  >
                    {statusError || statusNote}
                  </div>
                )}

                {/* Copy Skill Prompt Utility */}
                {selectedStyle !== 'auto' && (
                  <button
                    type="button"
                    onClick={handleCopySkillPrompt}
                    className="mt-3 inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#262932] px-3 py-2 text-xs font-medium text-[#9299A6] transition-colors hover:bg-[#1C1F26] hover:text-[#F1F3F5]"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#6EE7B7]" />
                        Copied skill prompt
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy active skill prompt
                      </>
                    )}
                  </button>
                )}
              </div>
            </aside>

            {/* Right Live Preview Stage */}
            <StudioStage
              ref={stageRef}
              srcDoc={activeDoc}
              duration={activeDuration}
              title={activeTitle}
              generating={generating}
              onRuntimeError={(msg) => setStatusError(msg)}
              onExportStateChange={(isExp, pct) => {
                setExporting(isExp);
                setExportPct(pct);
              }}
            />
          </div>
        )}

        {tab === 'skills' && (
          <SkillsView
            skills={skills}
            customSkills={customSkills}
            activeStyleId={selectedStyle}
            onSelectBuiltIn={(skillId) => {
              setSelectedStyle(skillId);
              loadStyleExample(skillId);
              setLeftMode('prompt');
              setTab('studio');
            }}
            onSelectCustom={(skill) => {
              setSelectedStyle(`custom:${skill.id}`);
              setGenerateMode('code');
              setLeftMode('prompt');
              setTab('studio');
            }}
            onImportCustomSkills={(imported) => {
              setCustomSkills((prev) => [...imported, ...prev]);
            }}
            onDeleteCustomSkill={(id) => {
              setCustomSkills((prev) => prev.filter((c) => c.id !== id));
              if (selectedStyle === `custom:${id}`) {
                setSelectedStyle(bundle?.first || 'graph');
              }
            }}
          />
        )}

        {tab === 'exports' && (
          <ExportsView
            projects={projects}
            onOpenProject={(p) => {
              setSelectedStyle(p.styleId);
              setPromptText(p.prompt);
              setGenerateMode(p.mode);
              setActiveTitle(p.title);
              setActiveDuration(p.duration);
              if (p.specJson) setSpecEditor(p.specJson);
              if (p.htmlDoc) {
                setCodeEditor(p.htmlDoc);
                setActiveDoc(injectErrorGuard(p.htmlDoc));
              }
              setTab('studio');
            }}
            onDownloadHtml={(p) => {
              if (p.htmlDoc) downloadHtmlFile(p.htmlDoc, p.title);
            }}
            onDeleteProject={(id) => {
              setProjects((prev) => prev.filter((p) => p.id !== id));
            }}
            onGoToStudio={() => setTab('studio')}
          />
        )}
      </main>
    </div>
  );
}

export default App;
