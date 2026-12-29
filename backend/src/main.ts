import { loadEnv } from './common/env';
loadEnv();

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/http-exception.filter';
import { buildDocsHtml, buildOpenApiSpec } from './common/openapi';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.use(helmet({ contentSecurityPolicy: false }));
  app.setGlobalPrefix('api/v1');
  const origins = (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({ origin: origins, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());

  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/api/v1/openapi.json', (_req: any, res: any) => res.json(buildOpenApiSpec()));
  httpAdapter.get('/api/v1/docs', (_req: any, res: any) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(buildDocsHtml());
  });

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  console.log(`PrepArena API listening on http://localhost:${port}/api/v1 (docs at /api/v1/docs)`);
}
bootstrap();
