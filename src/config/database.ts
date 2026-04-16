import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

export async function connectDB() {
  await prisma.$connect();
  console.log('✅ 数据库连接成功');
}

export async function disconnectDB() {
  await prisma.$disconnect();
}
