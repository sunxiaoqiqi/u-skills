import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { connectDB } from './config/database.js';
import { appConfig } from './config/app.js';
import { CleanupService } from './services/CleanupService.js';
import templateRoutes from './api/routes/templates.js';
import renderRoutes from './api/routes/render.js';
import mcpRoutes from './api/mcpAdapter.js';

dotenv.config();

const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000', 'https://sunxiaoqi.top'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));
app.use(express.json({ limit: '50mb' }));

app.get('/', (req, res) => {
  res.json({
    name: 'content-cloud-render',
    version: '1.0.0',
    status: 'running',
  });
});

app.use('/api/templates', templateRoutes);
app.use('/api/render', renderRoutes);
app.use('/mcp', mcpRoutes);

app.use('/output', express.static(path.join(process.cwd(), 'output')));

const cleanupService = new CleanupService();
cleanupService.startScheduler();

async function startServer() {
  try {
    await connectDB();

    app.listen(appConfig.port, () => {
      console.log(`🚀 云端渲染服务启动成功`);
      console.log(`📍 监听端口: ${appConfig.port}`);
      console.log(`🔗 访问地址: ${appConfig.baseUrl}`);
    });
  } catch (error) {
    console.error('❌ 服务启动失败:', error);
    process.exit(1);
  }
}

startServer();
