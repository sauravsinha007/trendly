import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  categoryCreateSchema,
  categoryOrderSchema,
  categoryUpdateSchema,
  maxPhotoBytes,
  type AdminCategory,
  type Staff,
} from '@trendly/shared';
import { CurrentStaff, StaffCan } from '../auth/staff.guard.js';
import { validate } from '../validate.js';
import { CategoriesService } from './categories.service.js';

/** Categories for the admin panel (A7). There is no delete: hide one instead. */
@Controller('admin/categories')
export class CategoriesController {
  constructor(@Inject(CategoriesService) private readonly categories: CategoriesService) {}

  @Get()
  @StaffCan('view', 'catalogue')
  list(): Promise<AdminCategory[]> {
    return this.categories.list();
  }

  @Post()
  @StaffCan('edit', 'catalogue')
  create(@CurrentStaff() me: Staff, @Body() body: unknown): Promise<AdminCategory> {
    return this.categories.create(me, validate(categoryCreateSchema, body));
  }

  /** Saves the order customers see them in. */
  @Put()
  @StaffCan('edit', 'catalogue')
  reorder(@CurrentStaff() me: Staff, @Body() body: unknown): Promise<AdminCategory[]> {
    return this.categories.reorder(me, validate(categoryOrderSchema, body));
  }

  @Put(':id')
  @StaffCan('edit', 'catalogue')
  update(@CurrentStaff() me: Staff, @Param('id') id: string, @Body() body: unknown): Promise<AdminCategory> {
    return this.categories.update(me, id, validate(categoryUpdateSchema, body));
  }

  /** Adds the image of its home page tile, or replaces the one it has. */
  @Put(':id/image')
  @StaffCan('edit', 'catalogue')
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: maxPhotoBytes, files: 1, fields: 0 } }))
  setImage(
    @CurrentStaff() me: Staff,
    @Param('id') id: string,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ): Promise<AdminCategory> {
    if (!file) throw new BadRequestException('Choose an image to upload');
    return this.categories.setImage(me, id, file.buffer);
  }
}
