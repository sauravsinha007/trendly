import { Inject, Module, type DynamicModule, type OnApplicationShutdown } from '@nestjs/common';
import { createDatabase, type PrismaClient } from '@trendly/database';

export const DATABASE = Symbol('DATABASE');

@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  private readonly db: PrismaClient;
  constructor(@Inject(DATABASE) db: object) {
    this.db = db as PrismaClient;
  }

  static register(url: string): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [{ provide: DATABASE, useFactory: () => createDatabase(url) }],
      exports: [DATABASE],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.db.$disconnect();
  }
}
