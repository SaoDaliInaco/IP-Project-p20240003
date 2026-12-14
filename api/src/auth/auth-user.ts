import type { Role } from '../generated/prisma/client.js';

// What JwtAuthGuard puts on request.user after checking the token
export interface AuthUser {
  id: number;
  email: string;
  role: Role;
}

// What is inside the JWT. "sub" (subject) is the standard name for the user id.
// Anyone can read a JWT payload (it is only base64), so nothing secret goes in here.
export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
}
