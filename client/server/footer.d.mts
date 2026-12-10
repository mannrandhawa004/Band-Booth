import type { IncomingMessage, ServerResponse } from "node:http";

export function createFooterHandler(options?: {
  databasePath?: string;
  adminEmails?: string[];
}): (request: IncomingMessage, response: ServerResponse, next: () => void) => Promise<void>;
