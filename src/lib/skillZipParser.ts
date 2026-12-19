import JSZip from 'jszip';
import type { CustomSkill } from '../types';

const TEXT_EXTENSIONS = ['.md', '.markdown', '.txt', '.json', '.yaml', '.yml', '.prompt'];

function isReadableSkillPath(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  if (lower.includes('__macosx/') || lower.includes('/.') || lower.startsWith('.')) {
    return false;
  }
  if (lower.includes('node_modules/') || lower.includes('package-lock.json')) {
    return false;
  }
  return TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function prettifySkillName(filePath: string, fallback: string): string {
  const parts = filePath.split('/').filter(Boolean);
  const fileName = parts[parts.length - 1] || fallback;
  const parent = parts.length >= 2 ? parts[parts.length - 2] : '';
  const raw =
    /^skill\.md$/i.test(fileName) || /^readme\.md$/i.test(fileName)
      ? parent || fileName
      : fileName.replace(/\.(md|markdown|txt|json|yaml|yml|prompt)$/i, '');
  return raw
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export async function parseSkillFile(file: File): Promise<CustomSkill[]> {
  const lower = file.name.toLowerCase();
  const now = Date.now();

  if (lower.endsWith('.zip')) {
    const buffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    const extracted: CustomSkill[] = [];
    const entries = Object.values(zip.files).filter(
      (entry) => !entry.dir && isReadableSkillPath(entry.name),
    );

    // Prioritize SKILL.md and prompt files
    entries.sort((a, b) => {
      const score = (n: string) => {
        const l = n.toLowerCase();
        if (l.endsWith('skill.md')) return 0;
        if (l.includes('prompt')) return 1;
        if (l.endsWith('.md')) return 2;
        return 3;
      };
      return score(a.name) - score(b.name) || a.name.localeCompare(b.name);
    });

    for (const entry of entries.slice(0, 30)) {
      const text = (await entry.async('string')).trim();
      if (text.length < 40) continue;
      extracted.push({
        id: `custom-${now}-${Math.random().toString(36).slice(2, 8)}`,
        name: prettifySkillName(entry.name, file.name),
        sourceFile: file.name,
        path: entry.name,
        instructions: text.slice(0, 20000),
        importedAt: now,
      });
    }

    if (extracted.length === 0) {
      throw new Error(
        'No readable skill files (.md, .txt, .json) were found inside this zip archive.',
      );
    }
    return extracted;
  }

  if (TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    const text = (await file.text()).trim();
    if (!text) {
      throw new Error('The selected skill file is empty.');
    }
    return [
      {
        id: `custom-${now}-${Math.random().toString(36).slice(2, 8)}`,
        name: prettifySkillName(file.name, file.name),
        sourceFile: file.name,
        path: file.name,
        instructions: text.slice(0, 20000),
        importedAt: now,
      },
    ];
  }

  throw new Error('Please upload a .zip archive or a .md / .txt / .json skill file.');
}
