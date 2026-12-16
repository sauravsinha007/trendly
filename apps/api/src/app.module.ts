import { Module, type DynamicModule } from '@nestjs/common';
import { DatabaseModule } from './database.module.js';
import { HealthController } from './health/health.controller.js';
import { ProductsController } from './products/products.controller.js';
import { ProductsService } from './products/products.service.js';

@Module({})
export class AppModule {
  static register(databaseUrl: string): DynamicModule {
    return {
      module: AppModule,
      imports: [DatabaseModule.register(databaseUrl)],
      controllers: [HealthController, ProductsController],
      providers: [ProductsService],
    };
  }
}
