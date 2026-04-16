import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { TemplateService } from '../../services/TemplateService.js';

const router = express.Router();
const templateService = new TemplateService();

router.use(authMiddleware);

router.post('/upload', async (req, res) => {
  try {
    const {
      localTemplateId,
      name,
      config,
      thumbnail,
      category,
      tags,
    } = req.body;

    if (!name || !config) {
      res.status(400).json({ error: '缺少必填字段: name 和 config' });
      return;
    }

    const template = await templateService.createOrUpdate({
      localTemplateId,
      name,
      config,
      thumbnail,
      category,
      tags,
    });

    res.json({
      success: true,
      template,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

router.get('/', async (req, res) => {
  try {
    const category = req.query.category as string | undefined;
    const templates = await templateService.list(category);
    res.json({
      success: true,
      templates,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const template = await templateService.findById(id);
    if (!template) {
      res.status(404).json({ success: false, error: '模板不存在' });
      return;
    }
    const config = await templateService.readConfig(template);
    res.json({
      success: true,
      template: { ...template, config },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await templateService.delete(id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
