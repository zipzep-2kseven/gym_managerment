import type { Response } from 'express';
import { config } from '../config/index.js';

// Password and social login share the exact session-cookie contract.
export function setAuthCookie(res: Response, token: string): void {
  res.cookie(config.cookie.name, token, {
    httpOnly: config.cookie.httpOnly,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    path: config.cookie.path,
    maxAge: config.cookie.maxAge,
  });
}
