import type { SKRSContext2D } from '@napi-rs/canvas';

export type CanvasRenderingContext2D = SKRSContext2D;

export interface TemplateConfig {
  version: string;
  objects: any[];
  background: string;
  width: number;
  height: number;
}

export interface FillData {
  [key: string]: string;
}

export interface RenderResult {
  success: boolean;
  buffer?: Buffer;
  width?: number;
  height?: number;
  format?: 'png' | 'jpeg';
  error?: string;
}

export interface CloudTemplate {
  id: number;
  localTemplateId: number | null;
  name: string;
  description: string | null;
  configPath: string;
  thumbnailPath: string | null;
  version: number;
  category: string | null;
  tags: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface RenderTask {
  id: number;
  taskId: string;
  templateId: number;
  status: string;
  inputData: string;
  outputPath: string | null;
  outputUrl: string | null;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
  expiresAt: Date | null;
}

export interface RenderTaskResult {
  taskId: string;
  templateId: number;
  status: string;
  outputUrl: string | null;
  outputPath: string | null;
  localEditUrl: string | null;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
  inputData?: string;
}
