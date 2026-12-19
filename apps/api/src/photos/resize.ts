import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import type { PhotoFile } from './photo-store.js';

/** Card, product page, and zoom or share image. */
const widths = [400, 800, 1600];
const smallestSide = 400;

/**
 * Turns an uploaded file into WebP copies for the store. Decoding it proves it is
 * a photo whatever its name says, and writing new files drops hidden details such
 * as where it was taken.
 */
export async function resizePhoto(file: Buffer): Promise<PhotoFile[]> {
  let photo: Buffer;
  let width: number;
  let height: number;
  try {
    const { format } = await sharp(file).metadata();
    if (!['jpeg', 'png', 'webp'].includes(format ?? '')) throw new Error('format');
    // Turned upright once, so the sizes below are measured the way people see it.
    const upright = await sharp(file, { limitInputPixels: 60_000_000 })
      .autoOrient()
      .resize({ width: 1600, withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .png({ compressionLevel: 1 })
      .toBuffer({ resolveWithObject: true });
    photo = upright.data;
    ({ width, height } = upright.info);
  } catch {
    throw new BadRequestException('This file cannot be used. Upload a JPG, PNG or WebP photo');
  }
  if (Math.min(width, height) < smallestSide) {
    throw new BadRequestException(`This photo is too small (${width} × ${height}). Use at least ${smallestSide} pixels on each side, 1,500 or more if you can`);
  }
  // Never enlarged: a 600 px photo is kept at 400 and 600.
  const sizes = [...widths.filter((size) => size < width), Math.min(width, 1600)];
  return Promise.all(
    sizes.map(async (size) => ({
      width: size,
      data: await sharp(photo).resize({ width: size }).webp({ quality: 80 }).toBuffer(),
    })),
  );
}
