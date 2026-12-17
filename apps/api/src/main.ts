import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { createApp } from './app.js';
import { loadEnv } from './env.js';

const env = loadEnv();
const app = await createApp(env);
await app.listen(env.PORT, '0.0.0.0');
new Logger('API').log(`Listening on port ${env.PORT} (${env.APP_ENV})`);
