import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import type { PrismaClient } from '@trendly/database';
import { DATABASE } from '../database.module.js';

@Controller('health')
export class HealthController {
  private readonly db: PrismaClient;
  constructor(@Inject(DATABASE) db: object) {
    this.db = db as PrismaClient;
  }

  /** The app is running. Does not wake the database. */
  @Get()
  live() {
    return { status: 'ok' };
  }

  /** The app can reach the database. */
  @Get('ready')
  async ready() {
    try {
      await this.db.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('The database cannot be reached');
    }
    return { status: 'ok' };
  }
}
