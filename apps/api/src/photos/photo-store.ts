import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { AwsClient } from 'aws4fetch';
import { missingPhotoSettings, type Env } from '../env.js';

export type PhotoFile = { width: number; data: Buffer };

/** Product and category photos in Cloudflare R2, through its S3-style API. The only code that holds the R2 keys. */
export class PhotoStore {
  private readonly log = new Logger('Photos');
  private readonly client: AwsClient | undefined;
  private readonly bucketUrl: string;
  private readonly publicUrl: string | undefined;

  constructor(env: Partial<Env>) {
    if (missingPhotoSettings(env).length === 0) {
      this.client = new AwsClient({
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
        service: 's3',
        region: 'auto',
        retries: 2,
      });
    }
    this.bucketUrl = `${env.R2_ENDPOINT?.replace(/\/+$/, '')}/${env.R2_BUCKET}`;
    this.publicUrl = env.PHOTO_BASE_URL?.replace(/\/+$/, '');
  }

  /** Web address of one size of an uploaded photo, or null when R2 is not set up here. */
  address(storageKey: string, width: number): string | null {
    return this.publicUrl ? `${this.publicUrl}/${fileKey(storageKey, width)}` : null;
  }

  /** Stops early with a clear message when uploads are not set up. */
  requireReady(): void {
    if (!this.client) {
      throw new ServiceUnavailableException('Photo uploads are not set up yet. Add the R2 settings, then restart the API');
    }
  }

  /** Saves every size, or none: if one fails, the others are removed again. */
  async save(storageKey: string, files: PhotoFile[]): Promise<void> {
    const results = await Promise.allSettled(
      files.map(({ width, data }) =>
        this.send('PUT', fileKey(storageKey, width), {
          body: new Uint8Array(data),
          headers: {
            'Content-Type': 'image/webp',
            // A photo's address never gets new content, so browsers may keep it for good.
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        }),
      ),
    );
    const failed = results.find((result) => result.status === 'rejected');
    if (!failed) return;
    this.log.error(`Saving ${storageKey} failed: ${String(failed.reason)}`);
    await this.remove(storageKey, files.map((file) => file.width));
    throw new ServiceUnavailableException('The photo could not be saved. Try again');
  }

  /** Best effort: a file left behind costs almost nothing, so a failure is logged, not shown. */
  async remove(storageKey: string, widths: number[]): Promise<void> {
    const results = await Promise.allSettled(widths.map((width) => this.send('DELETE', fileKey(storageKey, width))));
    for (const result of results) {
      if (result.status === 'rejected') this.log.warn(`Left behind in R2: ${storageKey} (${String(result.reason)})`);
    }
  }

  private async send(method: 'PUT' | 'DELETE', key: string, init: RequestInit = {}): Promise<void> {
    this.requireReady();
    const response = await this.client!.fetch(`${this.bucketUrl}/${key}`, {
      ...init,
      method,
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      const code = /<Code>(\w+)<\/Code>/.exec(await response.text())?.[1] ?? '';
      throw new Error(`R2 answered ${response.status} ${code}`.trim());
    }
  }
}

const fileKey = (storageKey: string, width: number) => `${storageKey}/${width}.webp`;
