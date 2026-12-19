import { Download, Play, Trash2, Film } from 'lucide-react';
import type { SavedProject } from '../types';

interface ExportsViewProps {
  projects: SavedProject[];
  onOpenProject: (project: SavedProject) => void;
  onDownloadHtml: (project: SavedProject) => void;
  onDeleteProject: (id: string) => void;
  onGoToStudio: () => void;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ExportsView({
  projects,
  onOpenProject,
  onDownloadHtml,
  onDeleteProject,
  onGoToStudio,
}: ExportsViewProps) {
  return (
    <div className="h-full overflow-y-auto studio-scroll">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <div className="border-b border-[#262932] pb-6">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F1F3F5]">
            Saved Animations
          </h1>
          <p className="mt-1.5 text-sm text-[#9299A6]">
            Projects you generate are stored locally in this browser. Reopen any project to edit its code or export it as WebM video or standalone HTML.
          </p>
        </div>

        {projects.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-[#262932] bg-[#15171C] px-6 py-16 text-center">
            <Film className="mx-auto h-8 w-8 text-[#9299A6]" />
            <h2 className="mt-3 font-display text-base font-medium text-[#F1F3F5]">
              No saved animations yet
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-[#9299A6]">
              Write a prompt in the Studio to generate your first coded animation video.
            </p>
            <button
              type="button"
              onClick={onGoToStudio}
              className="mt-5 cursor-pointer rounded-lg bg-[#E85D3F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#F26C4F]"
            >
              Open Studio
            </button>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-xl border border-[#262932] bg-[#15171C]">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#262932] text-xs font-medium text-[#9299A6]">
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Skill</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262932]">
                {projects.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-[#1C1F26]/60">
                    <td className="max-w-[280px] px-4 py-3">
                      <p className="truncate font-medium text-[#F1F3F5]">{p.title}</p>
                      <p className="truncate text-xs text-[#9299A6]">{p.prompt}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#CBD2DC]">{p.styleName}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-[#9299A6]">
                      {p.mode === 'code' ? 'Full Code' : 'Skill Spec'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-[#CBD2DC] tabular-nums">
                      {p.duration.toFixed(1)} s
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-[#9299A6] tabular-nums">
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenProject(p)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#262932] px-2.5 py-1 text-xs font-medium text-[#F1F3F5] transition-colors hover:bg-[#1C1F26]"
                        >
                          <Play className="h-3 w-3" />
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadHtml(p)}
                          aria-label={`Download ${p.title}`}
                          className="inline-flex cursor-pointer items-center rounded-md border border-[#262932] p-1.5 text-[#CBD2DC] transition-colors hover:bg-[#1C1F26] hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(p.id)}
                          aria-label={`Delete ${p.title}`}
                          className="inline-flex cursor-pointer items-center rounded-md border border-[#262932] p-1.5 text-[#9299A6] transition-colors hover:bg-[#1C1F26] hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
