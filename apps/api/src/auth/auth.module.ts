import { Module, type DynamicModule } from '@nestjs/common';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { DATABASE } from '../database.module.js';
import { Mailer } from '../email.js';
import type { Env } from '../env.js';
import { LoginLimits } from './login-limits.js';
import { LOGIN, LOGIN_ORIGINS, LoginController } from './login.controller.js';
import { createLogin } from './login.js';
import { StaffGuard } from './staff.guard.js';

@Module({})
export class AuthModule {
  static register(env: Env): DynamicModule {
    return {
      module: AuthModule,
      global: true,
      controllers: [LoginController],
      providers: [
        StaffGuard,
        LoginLimits,
        { provide: Mailer, useFactory: () => new Mailer(env) },
        { provide: LOGIN_ORIGINS, useValue: env.CORS_ORIGINS },
        {
          provide: LOGIN,
          inject: [DATABASE, Mailer],
          useFactory: (db: object, mailer: Mailer) =>
            createLogin(prismaAdapter(db, { provider: 'postgresql', transaction: true }), env, mailer),
        },
      ],
      exports: [StaffGuard, Mailer, LOGIN_ORIGINS],
    };
  }
}
