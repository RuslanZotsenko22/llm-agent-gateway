import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ProvidersFailedFilter } from './common/providers-failed.filter';

/** Shared by main.ts and the e2e tests, so both run the same pipeline. */
export function setupApp(app: INestApplication): void {
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new ProvidersFailedFilter());
  app.enableShutdownHooks();
}
