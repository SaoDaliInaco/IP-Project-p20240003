import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { PrismaExceptionFilter } from './common/prisma-exception.filter.js';

// The browser origins that may read our responses: only our own Vue app.
// WEB_ORIGIN can hold several, separated by commas (for example dev + production).
export function allowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  return (env.WEB_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

// Shared by main.ts and the e2e tests, so tests run the app exactly as it runs for real
export function configureApp(app: INestApplication) {
  // Security headers (Content-Security-Policy, nosniff, X-Frame-Options...)
  // and no "X-Powered-By: Express" telling attackers what we run (week 9, A05)
  app.use(helmet());

  // Behind nginx every request comes from 127.0.0.1. With TRUST_PROXY=1 Express reads
  // the real client IP from X-Forwarded-For, so the login rate limit is per user.
  if (process.env.TRUST_PROXY) {
    (app as NestExpressApplication).set(
      'trust proxy',
      Number(process.env.TRUST_PROXY),
    );
  }

  // Validate every request body and query against its DTO class
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties that are not in the DTO...
      forbidNonWhitelisted: true, // ...or rather, refuse the request with 400 (no mass assignment)
      transform: true, // turn the plain JSON into an instance of the DTO
    }),
  );
  // Database errors (duplicate email, row still in use) become the same error JSON.
  // Anything unexpected is a plain 500 "Internal server error": no stack trace, no SQL.
  app.useGlobalFilters(new PrismaExceptionFilter());

  // Only our own front end may read responses from a browser (never "*")
  app.enableCors({ origin: allowedOrigins() });
}
