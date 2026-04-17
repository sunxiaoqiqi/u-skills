import { Request, Response, NextFunction } from 'express';
import { appConfig } from '../../config/app.js';

export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing API key' });
    return;
  }

  const apiKey = authHeader.split(' ')[1];

  if (apiKey !== appConfig.apiKey) {
    res.status(401).json({ error: 'Unauthorized: Invalid API key' });
    return;
  }

  next();
}
