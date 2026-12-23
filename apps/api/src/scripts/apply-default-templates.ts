import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['log', 'error', 'warn'] });
  await app.close();
  console.log('Default templates applied.');
}
main().catch((e) => { console.error(e); process.exit(1); });
