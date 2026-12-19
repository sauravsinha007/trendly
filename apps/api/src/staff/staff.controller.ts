import { Body, Controller, Get, Inject, Param, Patch, Query } from '@nestjs/common';
import {
  pageQuerySchema,
  staffUpdateSchema,
  type ActivityList,
  type Staff,
} from '@trendly/shared';
import { AnyStaff, CurrentStaff, StaffCan } from '../auth/staff.guard.js';
import { validate } from '../validate.js';
import { StaffService } from './staff.service.js';

/** Who may use the admin panel, and what they changed (A1, A17). */
@Controller('admin')
export class StaffController {
  constructor(@Inject(StaffService) private readonly staff: StaffService) {}

  @Get('me')
  @AnyStaff()
  me(@CurrentStaff() me: Staff): Staff {
    return me;
  }

  @Get('staff')
  @StaffCan('view', 'settings')
  list(): Promise<Staff[]> {
    return this.staff.list();
  }

  @Patch('staff/:id')
  @StaffCan('edit', 'settings')
  update(@CurrentStaff() me: Staff, @Param('id') id: string, @Body() body: unknown): Promise<Staff> {
    return this.staff.update(me, id, validate(staffUpdateSchema, body));
  }

  @Get('activity')
  @StaffCan('view', 'settings')
  activity(@Query() query: unknown): Promise<ActivityList> {
    return this.staff.activity(validate(pageQuerySchema, query));
  }
}
