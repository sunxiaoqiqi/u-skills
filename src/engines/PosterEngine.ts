import { createCanvas, loadImage } from '@napi-rs/canvas';
import type { TemplateConfig, FillData, RenderResult, CanvasRenderingContext2D } from '../types/index.js';

export class PosterEngine {
  /**
   * 从JSON配置加载模板
   */
  loadTemplateFromJSON(json: string): TemplateConfig {
    try {
      return JSON.parse(json) as TemplateConfig;
    } catch (error) {
      throw new Error(`模板JSON解析失败: ${(error as Error).message}`);
    }
  }

  /**
   * 渲染海报
   */
  async render(templateConfig: TemplateConfig, data: FillData): Promise<RenderResult> {
    try {
      const { objects, background } = templateConfig;
      
      // 从模板配置中获取宽度和高度，使用模板规定的尺寸
      // 如果没有指定，使用1080*1440的默认尺寸
      const width = templateConfig.width || templateConfig.canvas?.width || 1080;
      const height = templateConfig.height || templateConfig.canvas?.height || 1440;

      console.log('渲染尺寸:', { width, height });
      console.log('填充数据:', data);

      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');

      // 绘制背景
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
      }

      // 绘制对象
      if (objects) {
        console.log('对象数量:', objects.length);
        for (let i = 0; i < objects.length; i++) {
          const obj = objects[i];
          if (!obj.visible) continue;
          
          console.log(`处理对象 ${i + 1}:`, { type: obj.type, text: obj.text, name: obj.name, left: obj.left, top: obj.top });
          
          switch (obj.type) {
            case 'textbox':
            case 'text':
              this.drawText(ctx, obj, data, i);
              break;
            case 'rect':
              this.drawRect(ctx, obj);
              break;
            case 'circle':
              this.drawCircle(ctx, obj);
              break;
            case 'image':
              await this.drawImage(ctx, obj);
              break;
            case 'path':
              this.drawPath(ctx, obj);
              break;
            default:
              console.log('未支持的对象类型:', obj.type);
          }
        }
      }

      const buffer = canvas.toBuffer('image/png');

      return {
        success: true,
        buffer,
        width,
        height,
        format: 'png',
      };
    } catch (error) {
      console.error('渲染错误:', error);
      return {
        success: false,
        error: `渲染失败: ${(error as Error).message}`,
      };
    }
  }

  /**
   * 绘制文本 - 支持中文和表情符号
   */
  private drawText(ctx: CanvasRenderingContext2D, textObj: any, data: FillData, index: number): void {
    // 设置字体 - 使用支持中文和表情符号的字体
    const fontSize = textObj.fontSize || 16;
    const fontWeight = textObj.fontWeight || 'normal';
    const fontStyle = textObj.fontStyle || 'normal';
    
    // 使用明确的中文字体和表情符号字体配置
    // 中文字体优先，表情符号字体放在后面
    const fontFamily = '"Microsoft YaHei", "SimHei", "PingFang SC", "Hiragino Sans GB", "WenQuanYi Micro Hei", "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
    
    // 设置颜色 - 使用原始颜色
    ctx.fillStyle = textObj.fill || '#000000';
    
    // 设置文本对齐
    ctx.textAlign = textObj.textAlign || 'left';
    ctx.textBaseline = 'middle';
    
    // 获取文本内容
    let text = textObj.text || '';
    
    // 填充数据 - 支持多种方式
    // 1. 通过name属性
    if (textObj.name && data[textObj.name]) {
      text = data[textObj.name];
      console.log(`通过name替换文本: ${textObj.name} -> ${text}`);
    }
    // 2. 通过text_1, text_2等索引方式
    else if (data[`text_${index + 1}`]) {
      text = data[`text_${index + 1}`];
      console.log(`通过索引替换文本: text_${index + 1} -> ${text}`);
    }
    
    console.log(`最终文本: ${text}`);
    
    // 计算位置
    let x = textObj.left || 0;
    let y = textObj.top || 0;
    
    console.log(`文本位置: left=${x}, top=${y}, originX=${textObj.originX}, originY=${textObj.originY}`);
    
    // 处理中心点对齐
    if (textObj.originX === 'center') {
      ctx.textAlign = 'center';
    }
    if (textObj.originY === 'center') {
      ctx.textBaseline = 'middle';
    }
    
    // 绘制文本
    ctx.fillText(text, x, y);
  }

  /**
   * 绘制矩形
   */
  private drawRect(ctx: CanvasRenderingContext2D, rectObj: any): void {
    const { left, top, width, height, fill, stroke, strokeWidth, angle, scaleX, scaleY } = rectObj;
    
    ctx.save();
    
    // 计算位置 - 根据 originX/originY 计算左上角坐标
    const x = left - (width * scaleX) / 2;
    const y = top - (height * scaleY) / 2;
    
    // 旋转
    if (angle) {
      ctx.translate(left, top);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.translate(-left, -top);
    }
    
    // 填充
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, width * scaleX, height * scaleY);
    }
    
    // 描边
    if (stroke && strokeWidth > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeWidth;
      ctx.strokeRect(x, y, width * scaleX, height * scaleY);
    }
    
    ctx.restore();
  }

  /**
   * 绘制圆形
   */
  private drawCircle(ctx: CanvasRenderingContext2D, circleObj: any): void {
    const { left, top, radius, fill, stroke, strokeWidth, scaleX, scaleY } = circleObj;
    
    ctx.save();
    
    const r = (radius || 50) * scaleX;
    
    ctx.beginPath();
    ctx.arc(left, top, r, 0, 2 * Math.PI);
    
    // 填充
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    
    // 描边
    if (stroke && strokeWidth > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    }
    
    ctx.restore();
  }

  /**
   * 绘制路径（支持各种形状）
   */
  private drawPath(ctx: CanvasRenderingContext2D, pathObj: any): void {
    try {
      const { left, top, width, height, fill, stroke, strokeWidth, path: pathData, scaleX, scaleY } = pathObj;
      
      if (!pathData || !Array.isArray(pathData) || pathData.length === 0) {
        return;
      }
      
      ctx.save();
      
      // 计算位置
      const x = left - (width * scaleX) / 2;
      const y = top - (height * scaleY) / 2;
      
      ctx.beginPath();
      
      // 绘制路径
      for (let i = 0; i < pathData.length; i++) {
        const point = pathData[i];
        
        switch (point[0]) {
          case 'M': // 移动到
            ctx.moveTo(x + point[1] * scaleX, y + point[2] * scaleY);
            break;
          case 'L': // 直线到
            ctx.lineTo(x + point[1] * scaleX, y + point[2] * scaleY);
            break;
          case 'Q': // 二次贝塞尔曲线
            ctx.quadraticCurveTo(
              x + point[1] * scaleX, y + point[2] * scaleY,
              x + point[3] * scaleX, y + point[4] * scaleY
            );
            break;
          case 'C': // 三次贝塞尔曲线
            ctx.bezierCurveTo(
              x + point[1] * scaleX, y + point[2] * scaleY,
              x + point[3] * scaleX, y + point[4] * scaleY,
              x + point[5] * scaleX, y + point[6] * scaleY
            );
            break;
          case 'Z': // 闭合路径
            ctx.closePath();
            break;
        }
      }
      
      // 填充
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      
      // 描边
      if (stroke && strokeWidth > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
      }
      
      ctx.restore();
    } catch (error) {
      console.error('绘制路径失败:', error);
    }
  }

  /**
   * 绘制图片 - 修复坐标问题
   */
  private async drawImage(ctx: CanvasRenderingContext2D, imageObj: any): Promise<void> {
    try {
      const { left, top, width, height, src, scaleX, scaleY, angle, originX, originY } = imageObj;
      
      // 计算实际绘制位置 - 根据 originX/originY 计算左上角坐标
      let x = left;
      let y = top;
      
      // 根据 originX 调整 x 坐标
      if (originX === 'center') {
        x = left - (width * scaleX) / 2;
      } else if (originX === 'right') {
        x = left - width * scaleX;
      }
      
      // 根据 originY 调整 y 坐标
      if (originY === 'center') {
        y = top - (height * scaleY) / 2;
      } else if (originY === 'bottom') {
        y = top - height * scaleY;
      }
      
      if (src.startsWith('data:')) {
        // Base64 图片
        const base64Data = src.split(',')[1];
        const buffer = Buffer.from(base64Data, 'base64');
        const image = await loadImage(buffer);
        
        ctx.save();
        
        // 如果有旋转角度，进行旋转
        if (angle) {
          ctx.translate(left, top);
          ctx.rotate((angle * Math.PI) / 180);
          ctx.translate(-left, -top);
        }
        
        ctx.drawImage(image, x, y, width * scaleX, height * scaleY);
        ctx.restore();
      } else {
        // 本地文件路径
        console.log('图片路径:', src);
        try {
          const image = await loadImage(src);
          
          ctx.save();
          
          // 如果有旋转角度，进行旋转
          if (angle) {
            ctx.translate(left, top);
            ctx.rotate((angle * Math.PI) / 180);
            ctx.translate(-left, -top);
          }
          
          ctx.drawImage(image, x, y, width * scaleX, height * scaleY);
          ctx.restore();
        } catch (error) {
          console.error('加载图片失败:', error);
        }
      }
    } catch (error) {
      console.error('绘制图片失败:', error);
    }
  }
}