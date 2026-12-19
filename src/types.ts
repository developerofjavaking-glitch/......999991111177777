export interface StyleEntry {
  template: string;
  defaults: Record<string, unknown>;
  example: Record<string, unknown>;
  three: boolean;
  dur: number | null;
  required: string[];
}

export interface StudioBundle {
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

export interface CustomSkill {
  id: string;
  name: string;
  sourceFile: string;
  path: string;
  instructions: string;
  importedAt: number;
}

export type AppTab = 'studio' | 'skills' | 'exports';
export type LeftMode = 'prompt' | 'code' | 'spec';
export type GenerateMode = 'code' | 'spec';

export interface SavedProject {
  id: string;
  title: string;
  prompt: string;
  styleId: string;
  styleName: string;
  mode: GenerateMode;
  duration: number;
  specJson?: string;
  htmlDoc?: string;
  createdAt: number;
}
