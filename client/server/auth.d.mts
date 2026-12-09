import type { IncomingMessage, ServerResponse } from "node:http";

export function createAuthHandler(options?: {
  databasePath?: string;
  secureCookies?: boolean;
  google?: { clientId?: string; clientSecret?: string; redirectUri?: string };
}): (request: IncomingMessage, response: ServerResponse, next: () => void) => Promise<void>;
