import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Inject,
  Param,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { maxPhotoBytes, photosUpdateSchema, type AdminProduct, type Staff } from '@trendly/shared';
import { CurrentStaff, StaffCan } from '../auth/staff.guard.js';
import { validate } from '../validate.js';
import { PhotosService } from './photos.service.js';

@Controller('admin/products/:productId/photos')
export class PhotosController {
  constructor(@Inject(PhotosService) private readonly photos: PhotosService) {}

  // The guard runs before the interceptor, so nobody else's file is even read.
  @Post()
  @StaffCan('edit', 'catalogue')
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: maxPhotoBytes, files: 1, fields: 0 } }))
  add(
    @CurrentStaff() me: Staff,
    @Param('productId') productId: string,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ): Promise<AdminProduct> {
    if (!file) throw new BadRequestException('Choose a photo to upload');
    return this.photos.add(me, productId, file.buffer);
  }

  @Put()
  @StaffCan('edit', 'catalogue')
  update(@CurrentStaff() me: Staff, @Param('productId') productId: string, @Body() body: unknown): Promise<AdminProduct> {
    return this.photos.update(me, productId, validate(photosUpdateSchema, body));
  }

  @Delete(':photoId')
  @StaffCan('edit', 'catalogue')
  remove(
    @CurrentStaff() me: Staff,
    @Param('productId') productId: string,
    @Param('photoId') photoId: string,
  ): Promise<AdminProduct> {
    return this.photos.remove(me, productId, photoId);
  }
}
