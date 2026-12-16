import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import type { Env } from './env.js';

export function configureApp(app: INestApplication, corsOrigins: string[]): void {
  app.setGlobalPrefix('v1');
  app.enableCors({ origin: corsOrigins });
  app.enableShutdownHooks();
}

export async function createApp(env: Env): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(env.DATABASE_URL));
  app.disable('x-powered-by');
  configureApp(app, env.CORS_ORIGINS);
  return app;
}
