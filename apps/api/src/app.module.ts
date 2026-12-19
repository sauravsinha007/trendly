import { Module, type DynamicModule } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesController } from './categories/categories.controller.js';
import { CategoriesService } from './categories/categories.service.js';
import { CouponsController } from './coupons/coupons.controller.js';
import { CouponsService } from './coupons/coupons.service.js';
import { DatabaseModule } from './database.module.js';
import { HealthController } from './health/health.controller.js';
import { PhotoStore } from './photos/photo-store.js';
import { PhotosController } from './photos/photos.controller.js';
import { PhotosService } from './photos/photos.service.js';
import { AdminProductsController } from './products/admin-products.controller.js';
import { AdminProductsService } from './products/admin-products.service.js';
import { ProductsController } from './products/products.controller.js';
import { ProductsService } from './products/products.service.js';
import { REGISTER_RULES, RegisterController } from './staff/register.controller.js';
import { StaffController } from './staff/staff.controller.js';
import { StaffService } from './staff/staff.service.js';
import type { Env } from './env.js';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [DatabaseModule.register(env.DATABASE_URL), AuthModule.register(env)],
      controllers: [HealthController, ProductsController, RegisterController, StaffController, AdminProductsController, PhotosController, CategoriesController, CouponsController],
      providers: [
        ProductsService,
        StaffService,
        {
          provide: REGISTER_RULES,
          useValue: { openOnThisComputer: env.APP_ENV === 'local', key: env.REGISTER_KEY ?? '' },
        },
        AdminProductsService,
        PhotosService,
        CategoriesService,
        CouponsService,
        { provide: PhotoStore, useFactory: () => new PhotoStore(env) },
      ],
    };
  }
}
