import { createHash, timingSafeEqual } from 'node:crypto';
import {
  Body,
  Controller,
  Header,
  Headers,
  Inject,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { registerSchema, type Staff } from '@trendly/shared';
import type { Request } from 'express';
import { OwnSitesOnly } from '../auth/login.controller.js';
import { validate } from '../validate.js';
import { StaffService } from './staff.service.js';

export const REGISTER_RULES = Symbol('REGISTER_RULES');
export interface RegisterRules {
  /** Calls from the computer the API runs on need no key. Only ever true on local. */
  openOnThisComputer: boolean;
  /** Empty means everyone else is refused. */
  key: string;
}

/** True when the caller is on the same computer as the API. */
export const isThisComputer = (address: string | undefined) =>
  address === '::1' || /^(::ffff:)?127\./.test(address ?? '');
const digest = (text: string) => createHash('sha256').update(text).digest();

/**
 * Registers admins and staff (A1). There is no screen for this. On local, calls from the
 * same computer need no key. Everyone else must hold REGISTER_KEY, because registering
 * makes admins: guard the key like a password. Without it, registering is off for them.
 */
@Controller('auth/register')
@UseGuards(OwnSitesOnly)
export class RegisterController {
  constructor(
    @Inject(StaffService) private readonly staff: StaffService,
    @Inject(REGISTER_RULES) private readonly rules: RegisterRules,
  ) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  register(
    @Headers('x-register-key') given: string | undefined,
    @Req() request: Request,
    @Body() body: unknown,
  ): Promise<Staff> {
    if (!(this.rules.openOnThisComputer && isThisComputer(request.socket.remoteAddress))) this.checkKey(given);
    return this.staff.register(validate(registerSchema, body));
  }

  private checkKey(given: string | undefined) {
    const { key } = this.rules;
    if (!key) throw new ServiceUnavailableException('Registering is off. Set REGISTER_KEY, then restart the API');
    if (!given || !timingSafeEqual(digest(given), digest(key))) {
      throw new UnauthorizedException('The register key is missing or not right');
    }
  }
}
