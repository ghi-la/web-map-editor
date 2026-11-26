import type { RequestHandler } from 'msw';

/** Default handlers; tests add specific ones with server.use(...). */
export const handlers: RequestHandler[] = [];
