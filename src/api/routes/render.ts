import express from 'express';
import fs from 'fs';
import { authMiddleware } from '../middleware/auth.js';
import { RenderService } from '../../services/RenderService.js';

const router = express.Router();
const renderService = new RenderService();

router.use(authMiddleware);

router.post('/', async (req, res) => {
  try {
    const { templateId, fillData } = req.body;

    console.log('接收到的原始数据:', { templateId, fillData });
    console.log('fillData类型:', typeof fillData);
    if (typeof fillData === 'object') {
      console.log('fillData内容:', JSON.stringify(fillData, null, 2));
    }

    if (!templateId || !fillData) {
      res.status(400).json({ error: '缺少必填字段: templateId 和 fillData' });
      return;
    }

    const task = await renderService.createTask(templateId, fillData);
    const result = await renderService.executeTask(task.taskId);

    res.json({
      success: result.status === 'success',
      taskId: result.taskId,
      templateId: result.templateId,
      status: result.status,
      outputUrl: result.outputUrl,
      localEditUrl: result.localEditUrl,
      error: result.errorMessage,
    });
  } catch (error: any) {
    console.error('渲染路由错误:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

router.get('/:taskId', async (req, res) => {
  try {
    const taskId = req.params.taskId;
    const task = await renderService.getByTaskId(taskId);

    if (!task) {
      res.status(404).json({ success: false, error: '任务不存在' });
      return;
    }

    res.json({
      success: true,
      task: {
        ...task,
        inputData: JSON.parse(task.inputData),
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

router.get('/output/:taskId.png', (req, res) => {
  try {
    const taskId = req.params.taskId;
    const outputPath = renderService.getOutputPath(taskId);

    if (!fs.existsSync(outputPath)) {
      res.status(404).json({ success: false, error: '文件不存在' });
      return;
    }

    res.setHeader('Content-Type', 'image/png');
    res.sendFile(outputPath);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// 测试用：创建一个测试渲染任务（用于测试协议唤起）
router.post('/test-task', async (req, res) => {
  try {
    const { templateId } = req.body;

    if (!templateId) {
      res.status(400).json({ success: false, error: '缺少 templateId' });
      return;
    }

    // 创建一个测试用的填充数据
    const testFillData = {
      text_1: '测试标题-' + Date.now(),
    };

    const task = await renderService.createTask(templateId, testFillData);
    
    // 立即执行渲染
    const result = await renderService.executeTask(task.taskId);

    res.json({
      success: result.status === 'success',
      taskId: result.taskId,
      templateId: result.templateId,
      status: result.status,
      outputUrl: result.outputUrl,
      localEditUrl: result.localEditUrl,
      error: result.errorMessage,
    });
  } catch (error: any) {
    console.error('测试任务路由错误:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;