import fs from 'fs/promises';
import path from 'path';
import { prisma } from '../config/database.js';
import type { CloudTemplate } from '../types/index.js';

const TEMPLATES_DIR = path.join(process.cwd(), 'templates');

export class TemplateService {
  /**
   * 创建或更新模板
   */
  async createOrUpdate(data: {
    localTemplateId?: number;
    name: string;
    config: any;
    thumbnail?: string;
    category?: string;
    tags?: string[];
  }): Promise<CloudTemplate> {
    const { localTemplateId, name, config, thumbnail, category, tags } = data;

    const configJson = JSON.stringify(config);
    const fileName = `${Date.now()}_${name.replace(/[^a-z0-9]/gi, '_')}.json`;
    const configPath = path.join(TEMPLATES_DIR, fileName);

    await fs.writeFile(configPath, configJson, 'utf-8');

    let thumbnailPath: string | undefined;
    if (thumbnail) {
      const thumbFileName = `${Date.now()}_${name.replace(/[^a-z0-9]/gi, '_')}_thumb.png`;
      thumbnailPath = path.join(TEMPLATES_DIR, thumbFileName);
      const buffer = Buffer.from(thumbnail.split(',')[1], 'base64');
      await fs.writeFile(thumbnailPath, buffer);
    }

    const tagsStr = tags ? JSON.stringify(tags) : undefined;

    const existing = await prisma.cloudTemplate.findFirst({
      where: { localTemplateId },
    });

    if (existing) {
      const updated = await prisma.cloudTemplate.update({
        where: { id: existing.id },
        data: {
          name,
          configPath,
          thumbnailPath,
          version: existing.version + 1,
          category,
          tags: tagsStr,
        },
      });
      return updated;
    }

    const created = await prisma.cloudTemplate.create({
      data: {
        localTemplateId,
        name,
        configPath,
        thumbnailPath,
        category,
        tags: tagsStr,
      },
    });

    return created;
  }

  /**
   * 根据云端ID查找模板
   */
  async findById(id: number): Promise<CloudTemplate | null> {
    return prisma.cloudTemplate.findUnique({ where: { id } });
  }

  /**
   * 根据本地模板ID查找模板
   */
  async findByLocalTemplateId(localTemplateId: number): Promise<CloudTemplate | null> {
    return prisma.cloudTemplate.findFirst({ where: { localTemplateId } });
  }

  /**
   * 列出所有模板
   */
  async list(category?: string): Promise<CloudTemplate[]> {
    const where = category ? { category } : undefined;
    return prisma.cloudTemplate.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
    });
  }

  /**
   * 删除模板
   */
  async delete(id: number): Promise<void> {
    const template = await this.findById(id);
    if (!template) return;

    try {
      await fs.unlink(template.configPath);
      if (template.thumbnailPath) {
        await fs.unlink(template.thumbnailPath);
      }
    } catch (error) {
      console.warn('删除模板文件失败:', error);
    }

    await prisma.cloudTemplate.delete({ where: { id } });
  }

  /**
   * 读取模板配置
   */
  async readConfig(template: CloudTemplate): Promise<any> {
    const content = await fs.readFile(template.configPath, 'utf-8');
    return JSON.parse(content);
  }
}
