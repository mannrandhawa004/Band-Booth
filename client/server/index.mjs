import { createServer } from "node:http";
import { createAuthHandler } from "./auth.mjs";

const auth = createAuthHandler();
const port = Number(process.env.AUTH_PORT ?? 3000);
createServer((request, response) => {
  void auth(request, response, () => {
    response.writeHead(404).end();
  });
}).listen(port, "127.0.0.1", () => {
  console.log(`Account API listening on http://127.0.0.1:${port}`);
});
