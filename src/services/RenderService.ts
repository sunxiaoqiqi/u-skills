import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { prisma } from '@/config/database.js';
import { appConfig } from '@/config/app.js';
import { cleanupConfig } from '@/config/app.js';
import { TemplateService } from './TemplateService.js';
import { PosterEngine } from '@/engines/PosterEngine.js';
import type { RenderTask } from '@/types';

const OUTPUT_DIR = path.join(process.cwd(), 'output');
const templateService = new TemplateService();
const posterEngine = new PosterEngine();

export interface RenderTaskResult {
  taskId: string;
  templateId: number;
  status: RenderTask['status'];
  outputUrl: string | null;
  outputPath: string | null;
  localEditUrl: string | null;
  errorMessage: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

export class RenderService {
  /**
   * 创建渲染任务
   */
  async createTask(templateId: number, inputData: Record<string, string>): Promise<RenderTaskResult> {
    const taskId = randomUUID();

    const expireDays = cleanupConfig.expireDays;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expireDays);

    const task = await prisma.cloudRenderTask.create({
      data: {
        taskId,
        templateId,
        status: 'pending',
        inputData: JSON.stringify(inputData),
        expiresAt,
      },
    });

    return {
      taskId: task.taskId,
      templateId: task.templateId,
      status: task.status as RenderTask['status'],
      outputUrl: task.outputUrl,
      outputPath: task.outputPath,
      localEditUrl: null, // 初始为 null，渲染完成后更新
      errorMessage: task.errorMessage,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
    };
  }

  /**
   * 执行渲染
   */
  async executeTask(taskId: string): Promise<RenderTaskResult> {
    let task = await this.getByTaskId(taskId);
    if (!task) throw new Error('任务不存在');

    try {
      task = await this.updateStatus(taskId, 'processing');

      const template = await templateService.findByLocalTemplateId(task.templateId);
    if (!template) throw new Error('模板不存在');

    const templateConfig = await templateService.readConfig(template);
      const fillData = JSON.parse(task.inputData);

      const result = await posterEngine.render(templateConfig, fillData);

      if (!result.success || !result.buffer) {
        throw new Error(result.error || '渲染失败');
      }

      const outputFileName = `${taskId}.png`;
      const outputPath = path.join(OUTPUT_DIR, outputFileName);
      await fs.writeFile(outputPath, result.buffer);

      const outputUrl = `${appConfig.baseUrl}/output/${outputFileName}`;
      
      // 生成本地编辑链接（包含 taskId，以便获取完整的渲染配置）
      const localEditUrl = `design://edit/template/${template.localTemplateId || task.templateId}?taskId=${taskId}`;
      
      console.log('生成本地编辑链接:', localEditUrl);
      console.log('  template.localTemplateId:', template.localTemplateId);
      console.log('  task.templateId:', task.templateId);

      task = await this.updateStatus(taskId, 'success', outputPath, outputUrl, undefined, localEditUrl);

      return {
        taskId: task.taskId,
        templateId: task.templateId,
        status: task.status as RenderTask['status'],
        outputUrl: task.outputUrl,
        outputPath: task.outputPath,
        localEditUrl: localEditUrl,
        errorMessage: task.errorMessage,
        createdAt: task.createdAt,
        completedAt: task.completedAt,
      };
    } catch (error) {
      const errorMessage = (error as Error).message;
      task = await this.updateStatus(taskId, 'failed', undefined, undefined, errorMessage);
      throw error;
    }
  }

  /**
   * 根据taskId获取任务
   */
  async getByTaskId(taskId: string): Promise<RenderTaskResult | null> {
    const task = await prisma.cloudRenderTask.findUnique({ where: { taskId } });
    if (!task) return null;

    return {
      taskId: task.taskId,
      templateId: task.templateId,
      status: task.status as RenderTask['status'],
      outputUrl: task.outputUrl,
      outputPath: task.outputPath,
      localEditUrl: task.localEditUrl,
      errorMessage: task.errorMessage,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
      inputData: task.inputData,
    };
  }

  /**
   * 更新任务状态
   */
  private async updateStatus(
    taskId: string,
    status: RenderTask['status'],
    outputPath?: string,
    outputUrl?: string,
    errorMessage?: string,
    localEditUrl?: string
  ): Promise<RenderTask> {
    const data: any = { status };

    if (outputPath !== undefined) data.outputPath = outputPath;
    if (outputUrl !== undefined) data.outputUrl = outputUrl;
    if (errorMessage !== undefined) data.errorMessage = errorMessage;
    if (localEditUrl !== undefined) data.localEditUrl = localEditUrl;

    if (status === 'success' || status === 'failed') {
      data.completedAt = new Date();
    }

    return prisma.cloudRenderTask.update({
      where: { taskId },
      data,
    });
  }

  /**
   * 获取结果输出路径
   */
  getOutputPath(taskId: string): string {
    return path.join(OUTPUT_DIR, `${taskId}.png`);
  }

  /**
   * 获取结果URL
   */
  getResultUrl(taskId: string): string {
    return `${appConfig.baseUrl}/output/${taskId}.png`;
  }
}