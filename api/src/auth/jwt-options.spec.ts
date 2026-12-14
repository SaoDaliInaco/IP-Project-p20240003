import { jwtOptions } from './jwt-options.js';

describe('jwtOptions', () => {
  it('refuses to start without a secret', () => {
    expect(() => jwtOptions({})).toThrow(/JWT_SECRET/);
  });

  it('refuses a short, guessable secret', () => {
    expect(() => jwtOptions({ JWT_SECRET: 'secret' })).toThrow(/32/);
  });

  it('uses the secret from the environment and expires tokens after 1 hour', () => {
    const secret = 'x'.repeat(32);
    const options = jwtOptions({ JWT_SECRET: secret });
    expect(options.secret).toBe(secret);
    expect(options.signOptions?.expiresIn).toBe('1h');
  });
});
