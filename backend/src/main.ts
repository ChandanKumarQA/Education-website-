import { loadEnv } from './common/env';
loadEnv();

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/http-exception.filter';
import { buildDocsHtml, buildOpenApiSpec } from './common/openapi';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(
    json({
      limit: '15mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );
  app.use(urlencoded({ extended: true, limit: '15mb' }));
  app.use(helmet({ contentSecurityPolicy: false }));
  app.setGlobalPrefix('api/v1');

  const rawOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || rawOrigins.includes('*') || rawOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (origin.endsWith('.vercel.app') && process.env.ALLOW_VERCEL_ORIGINS !== 'false') {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());

  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/', (_req: any, res: any) =>
    res.json({
      service: 'EngineersGuru API',
      status: 'ok',
      health: '/api/v1/health',
      docs: '/api/v1/docs',
      openapi: '/api/v1/openapi.json',
    }),
  );
  httpAdapter.get('/api/v1/openapi.json', (_req: any, res: any) => res.json(buildOpenApiSpec()));
  httpAdapter.get('/api/v1/docs', (_req: any, res: any) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(buildDocsHtml());
  });

  const port = Number(process.env.PORT || 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`EngineersGuru API listening on http://0.0.0.0:${port}/api/v1 (docs at /api/v1/docs)`);
}
bootstrap();
