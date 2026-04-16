import express from 'express';
import { TemplateService } from '../services/TemplateService.js';
import { RenderService } from '../services/RenderService.js';
import { authMiddleware } from './middleware/auth.js';

const router = express.Router();
const templateService = new TemplateService();
const renderService = new RenderService();

router.use(authMiddleware);

interface MCPRequest {
  jsonrpc: string;
  id: string;
  method: string;
  params: any;
}

interface MCPResponse {
  jsonrpc: string;
  id: string;
  result?: any;
  error?: { code: number; message: string };
}

const tools = [
  {
    name: 'list_available_templates',
    description: '列出所有可用的海报模板',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          description: '模板分类，可选',
        },
      },
    },
  },
  {
    name: 'render_poster_by_template',
    description: '使用指定模板ID渲染海报，传入填充数据',
    inputSchema: {
      type: 'object',
      properties: {
        templateId: {
          type: 'number',
          description: '模板ID',
        },
        fillData: {
          type: 'object',
          description: '填充数据，key是占位符名称，value是填充内容',
        },
      },
      required: ['templateId', 'fillData'],
    },
  },
  {
    name: 'get_render_result',
    description: '获取渲染任务结果',
    inputSchema: {
      type: 'object',
      properties: {
        taskId: {
          type: 'string',
          description: '任务ID',
        },
      },
      required: ['taskId'],
    },
  },
];

router.post('/', async (req, res) => {
  try {
    const mcpReq = req.body as MCPRequest;
    const { id, method, params } = mcpReq;

    let result: any;

    switch (method) {
      case 'tools/list':
        result = { tools };
        break;

      case 'tools/call': {
        const { name, arguments: args } = params;
        result = await handleToolCall(name, args);
        break;
      }

      default:
        throw new Error(`Method not found: ${method}`);
    }

    const mcpRes: MCPResponse = {
      jsonrpc: '2.0',
      id,
      result,
    };

    res.json(mcpRes);
  } catch (error: any) {
    const mcpRes: MCPResponse = {
      jsonrpc: '2.0',
      id: req.body.id,
      error: {
        code: -32603,
        message: error.message,
      },
    };
    res.status(500).json(mcpRes);
  }
});

async function handleToolCall(name: string, args: any): Promise<any> {
  switch (name) {
    case 'list_available_templates': {
      const category = args.category as string | undefined;
      const templates = await templateService.list(category);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              templates.map(t => ({
                id: t.id,
                name: t.name,
                description: t.description,
                category: t.category,
                version: t.version,
                updatedAt: t.updatedAt,
              })),
              null,
              2
            ),
          },
        ],
      };
    }

    case 'render_poster_by_template': {
      const { templateId, fillData } = args;

      if (!templateId || !fillData) {
        throw new Error('缺少必填参数: templateId 和 fillData');
      }

      const task = await renderService.createTask(templateId, fillData);
      const result = await renderService.executeTask(task.taskId);

      if (result.status === 'success') {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  success: true,
                  taskId: result.taskId,
                  templateId: result.templateId,
                  outputUrl: result.outputUrl,
                  localEditUrl: result.localEditUrl,
                  message: '渲染成功',
                },
                null,
                2
              ),
            },
          ],
        };
      } else {
        throw new Error(result.errorMessage || '渲染失败');
      }
    }

    case 'get_render_result': {
      const { taskId } = args;
      const task = await renderService.getByTaskId(taskId);

      if (!task) {
        throw new Error('任务不存在');
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                taskId: task.taskId,
                templateId: task.templateId,
                status: task.status,
                outputUrl: task.outputUrl,
                localEditUrl: task.localEditUrl,
                error: task.errorMessage,
              },
              null,
              2
            ),
          },
        ],
      };
    }

    default:
      throw new Error(`Tool not found: ${name}`);
  }
}

export default router;