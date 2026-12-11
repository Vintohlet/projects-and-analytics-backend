import type { Role } from '../../generated/prisma/client.js';

export interface JwtPayload {
  sub: string;
  email: string;
  username: string;
  role: Role;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
}
