import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { createApp } from './app.js';
import { loadEnv, missingPhotoSettings } from './env.js';

const env = loadEnv();
const app = await createApp(env);
await app.listen(env.PORT, '0.0.0.0');
const missing = missingPhotoSettings(env);
if (missing.length) new Logger('Photos').warn(`Uploads are off. Still to set: ${missing.join(', ')}`);
new Logger('API').log(`Listening on port ${env.PORT} (${env.APP_ENV})`);
