import { useRef, useState } from 'react';
import { Upload, X, FileText, Trash2 } from 'lucide-react';
import type { CustomSkill, SkillMeta } from '../types';
import { SkillSchematic } from './SkillSchematic';
import { parseSkillFile } from '../lib/skillZipParser';

interface SkillsViewProps {
  skills: SkillMeta[];
  customSkills: CustomSkill[];
  activeStyleId: string;
  onSelectBuiltIn: (skillId: string) => void;
  onSelectCustom: (skill: CustomSkill) => void;
  onImportCustomSkills: (skills: CustomSkill[]) => void;
  onDeleteCustomSkill: (id: string) => void;
}

type FilterKey = 'all' | '3D Scene' | 'Motion Graphics' | 'Data & Maps' | 'custom';

export function SkillsView({
  skills,
  customSkills,
  activeStyleId,
  onSelectBuiltIn,
  onSelectCustom,
  onImportCustomSkills,
  onDeleteCustomSkill,
}: SkillsViewProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');
  const [viewingPrompt, setViewingPrompt] = useState<{
    title: string;
    subtitle: string;
    content: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setUploadError('');
    setUploadNotice('');
    try {
      const parsed = await parseSkillFile(file);
      onImportCustomSkills(parsed);
      setUploadNotice(`Loaded ${parsed.length} skill${parsed.length === 1 ? '' : 's'} from ${file.name}`);
      setFilter('custom');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to parse skill file.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const visibleBuiltIn =
    filter === 'custom'
      ? []
      : filter === 'all'
        ? skills
        : skills.filter((s) => s.category === filter);

  const visibleCustom = filter === 'all' || filter === 'custom' ? customSkills : [];

  const filterTabs: Array<{ key: FilterKey; label: string }> = [
    { key: 'all', label: 'All Skills' },
    { key: '3D Scene', label: '3D Scenes' },
    { key: 'Motion Graphics', label: 'Motion Graphics' },
    { key: 'Data & Maps', label: 'Data & Maps' },
    { key: 'custom', label: `Uploaded (${customSkills.length})` },
  ];

  return (
    <div className="h-full overflow-y-auto studio-scroll">
      <div className="mx-auto max-w-6xl px-6 py-8">
        {/* Header & Upload Action */}
        <div className="flex flex-col gap-6 border-b border-[#262932] pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F5]">
              Animation Skills
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#9299A6]">
              Choose one of the 13 built-in styles extracted from your studio pack, or upload{' '}
              <span className="font-mono text-[#F1F3F5]">animation-skills-universal.zip</span> (or any{' '}
              <span className="font-mono text-[#F1F3F5]">.md</span> /{' '}
              <span className="font-mono text-[#F1F3F5]">.txt</span> skill file) to generate videos with its rules.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,.md,.markdown,.txt,.json,.yaml,.yml,.prompt"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#E85D3F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#F26C4F] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              {uploading ? 'Reading archive...' : 'Upload Skill Zip'}
            </button>
            {uploadNotice && <p className="text-xs text-[#6EE7B7]">{uploadNotice}</p>}
            {uploadError && <p className="text-xs text-[#FCA5A5]">{uploadError}</p>}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-1 border-b border-[#262932] pb-4">
          {filterTabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#1C1F26] text-[#F1F3F5]'
                    : 'text-[#9299A6] hover:bg-[#15171C] hover:text-[#F1F3F5]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Uploaded Custom Skills */}
        {visibleCustom.length > 0 && (
          <section className="mt-8">
            <h2 className="font-display text-base font-medium text-[#F1F3F5]">
              Uploaded Skill Files
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleCustom.map((skill) => {
                const isActive = activeStyleId === `custom:${skill.id}`;
                return (
                  <div
                    key={skill.id}
                    className={`flex flex-col justify-between rounded-xl border bg-[#15171C] p-4 transition-colors ${
                      isActive ? 'border-[#E85D3F]' : 'border-[#262932] hover:border-[#3A3F4D]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
                          {skill.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomSkill(skill.id)}
                          aria-label={`Remove ${skill.name}`}
                          className="cursor-pointer rounded p-1 text-[#9299A6] transition-colors hover:bg-[#1C1F26] hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 truncate text-xs text-[#9299A6]">
                        {skill.sourceFile} · {skill.path}
                      </p>
                      <p className="mt-3 line-clamp-3 font-mono text-xs leading-relaxed text-[#B6BDC9]">
                        {skill.instructions}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center gap-2 border-t border-[#262932] pt-3">
                      <button
                        type="button"
                        onClick={() => onSelectCustom(skill)}
                        className="flex-1 cursor-pointer whitespace-nowrap rounded-lg bg-[#E85D3F] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#F26C4F]"
                      >
                        Use Skill
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setViewingPrompt({
                            title: skill.name,
                            subtitle: skill.path,
                            content: skill.instructions,
                          })
                        }
                        className="cursor-pointer whitespace-nowrap rounded-lg border border-[#262932] px-3 py-1.5 text-xs font-medium text-[#F1F3F5] transition-colors hover:bg-[#1C1F26]"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {filter === 'custom' && customSkills.length === 0 && (
          <div className="mt-10 rounded-xl border border-dashed border-[#262932] bg-[#15171C] px-6 py-14 text-center">
            <FileText className="mx-auto h-8 w-8 text-[#9299A6]" />
            <h3 className="mt-3 font-display text-base font-medium text-[#F1F3F5]">
              No uploaded skill files yet
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#9299A6]">
              Select your <span className="font-mono text-[#F1F3F5]">animation-skills-universal.zip</span> archive or any markdown skill prompt. It is parsed locally in your browser and saved for future sessions.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#E85D3F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#F26C4F]"
            >
              <Upload className="h-4 w-4" />
              Choose File
            </button>
          </div>
        )}

        {/* Built-in Studio Styles */}
        {visibleBuiltIn.length > 0 && (
          <section className="mt-8">
            {visibleCustom.length > 0 && (
              <h2 className="mb-4 font-display text-base font-medium text-[#F1F3F5]">
                Built-in Studio Styles
              </h2>
            )}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleBuiltIn.map((skill) => {
                const isActive = activeStyleId === skill.id;
                return (
                  <article
                    key={skill.id}
                    className={`flex flex-col overflow-hidden rounded-xl border bg-[#15171C] transition-colors ${
                      isActive ? 'border-[#E85D3F]' : 'border-[#262932] hover:border-[#3A3F4D]'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#262932] bg-[#0E0F12]">
                      <SkillSchematic id={skill.id} />
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
                        {skill.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#9299A6] tabular-nums">
                        {skill.category} · {skill.engine} · {skill.duration ? `${skill.duration.toFixed(1)} s` : 'Dynamic'}
                      </p>
                      <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#B6BDC9]">
                        {skill.summary}
                      </p>
                      <div className="mt-4 flex items-center gap-2 border-t border-[#262932] pt-3">
                        <button
                          type="button"
                          onClick={() => onSelectBuiltIn(skill.id)}
                          className="flex-1 cursor-pointer whitespace-nowrap rounded-lg bg-[#E85D3F] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#F26C4F]"
                        >
                          Use Skill
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setViewingPrompt({
                              title: skill.name,
                              subtitle: `${skill.id} · ${skill.engine}`,
                              content: skill.prompt,
                            })
                          }
                          className="cursor-pointer whitespace-nowrap rounded-lg border border-[#262932] px-3 py-1.5 text-xs font-medium text-[#F1F3F5] transition-colors hover:bg-[#1C1F26]"
                        >
                          View Spec
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Prompt Inspection Modal */}
      {viewingPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setViewingPrompt(null)}
        >
          <div
            className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#262932] bg-[#15171C]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#262932] px-5 py-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#F1F3F5]">
                  {viewingPrompt.title}
                </h3>
                <p className="mt-0.5 text-xs text-[#9299A6]">{viewingPrompt.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingPrompt(null)}
                aria-label="Close"
                className="cursor-pointer rounded-md p-1.5 text-[#9299A6] transition-colors hover:bg-[#1C1F26] hover:text-[#F1F3F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="studio-scroll flex-1 overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-[#CBD2DC]">
              {viewingPrompt.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
