import express, { type NextFunction, type Request, type Response } from 'express';
import { apiRouter } from './routes';

/** Builds the Express app with the API mounted. Used by server.ts and by the API tests. */
export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use('/api', apiRouter);
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'ไม่พบ API ที่เรียก' });
  });
  // Never send stack traces or internal paths to the client.
  app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    const status = err.status && err.status < 500 ? err.status : 500;
    res.status(status).json({
      error:
        status === 413
          ? 'ข้อมูลมีขนาดใหญ่เกินไป ระบบจึงไม่ได้บันทึก'
          : status < 500
            ? 'รูปแบบคำขอไม่ถูกต้อง'
            : 'เซิร์ฟเวอร์เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง',
    });
  });
  return app;
}
