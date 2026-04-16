-- CreateTable
CREATE TABLE "cloud_templates" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "localTemplateId" INTEGER,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "configPath" TEXT NOT NULL,
    "thumbnailPath" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "category" TEXT,
    "tags" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "cloud_render_tasks" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "taskId" TEXT NOT NULL,
    "templateId" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "inputData" TEXT NOT NULL,
    "outputPath" TEXT,
    "outputUrl" TEXT,
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "expiresAt" DATETIME
);

-- CreateIndex
CREATE UNIQUE INDEX "cloud_render_tasks_taskId_key" ON "cloud_render_tasks"("taskId");
