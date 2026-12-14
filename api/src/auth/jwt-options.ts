import type { JwtModuleOptions } from '@nestjs/jwt';

// The app refuses to start without a strong secret. A default like "secret" would let
// anyone who guesses it sign their own token with "role": "ADMIN" (week 9, A02).
export const MIN_SECRET_LENGTH = 32;

export function jwtOptions(
  env: NodeJS.ProcessEnv = process.env,
): JwtModuleOptions {
  const secret = env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      'JWT_SECRET is not set: add it to api/.env (see .env.example)',
    );
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters long`,
    );
  }
  return {
    secret,
    // A stolen token stops working after one hour
    signOptions: { expiresIn: '1h', algorithm: 'HS256' },
    // Only accept the algorithm we sign with (no "alg": "none" tricks)
    verifyOptions: { algorithms: ['HS256'] },
  };
}
