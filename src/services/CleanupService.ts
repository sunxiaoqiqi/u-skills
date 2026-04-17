import fs from 'fs/promises';
import path from 'path';
import schedule from 'node-schedule';
import { prisma } from '../config/database.js';
import { cleanupConfig } from '../config/app.js';

const OUTPUT_DIR = path.join(process.cwd(), 'output');

export class CleanupService {
  /**
   * 启动定时清理任务
   * 每天凌晨 2 点执行
   */
  startScheduler(): void {
    schedule.scheduleJob('0 2 * * *', async () => {
      console.log('🧹 开始执行定时清理...');
      try {
        const deletedCount = await this.cleanupExpiredFiles();
        console.log(`🧹 定时清理完成，删除了 ${deletedCount} 个过期文件`);
        await this.checkStorageQuota();
      } catch (error) {
        console.error('🧹 定时清理失败:', error);
      }
    });
    console.log('✅ 清理定时任务已启动，每天凌晨 2 点执行');
  }

  /**
   * 清理过期文件
   */
  async cleanupExpiredFiles(): Promise<number> {
    const now = new Date();
    const expiredTasks = await prisma.cloudRenderTask.findMany({
      where: {
        expiresAt: {
          lt: now,
        },
        outputPath: {
          not: null,
        },
      },
    });

    let deletedCount = 0;

    for (const task of expiredTasks) {
      if (task.outputPath) {
        try {
          await fs.unlink(task.outputPath);
          deletedCount++;
        } catch (error) {
          console.warn(`删除文件失败 ${task.outputPath}:`, error);
        }
      }
    }

    return deletedCount;
  }

  /**
   * 检查存储配额，超过限额删除最早的文件
   */
  async checkStorageQuota(): Promise<void> {
    const maxBytes = cleanupConfig.maxStorageGB * 1024 * 1024 * 1024;

    const tasks = await prisma.cloudRenderTask.findMany({
      where: {
        outputPath: {
          not: null,
        },
        status: 'success',
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    let totalSize = 0;
    const toDelete: typeof tasks = [];

    for (const task of tasks) {
      if (!task.outputPath) continue;

      try {
        const stats = await fs.stat(task.outputPath);
        totalSize += stats.size;

        if (totalSize > maxBytes) {
          toDelete.push(task);
        }
      } catch (error) {
        console.warn(`获取文件大小失败 ${task.outputPath}:`, error);
      }
    }

    if (toDelete.length > 0) {
      console.log(`💾 存储超过限额，需要删除 ${toDelete.length} 个最早的文件`);

      for (const task of toDelete) {
        if (task.outputPath) {
          try {
            await fs.unlink(task.outputPath);
          } catch (error) {
            console.warn(`删除文件失败 ${task.outputPath}:`, error);
          }
        }
      }

      console.log(`💾 已清理 ${toDelete.length} 个文件，释放存储空间`);
    }
  }
}
