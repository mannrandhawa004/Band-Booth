import { createServer } from "node:http";
import { createAuthHandler } from "./auth.mjs";
import { createFooterHandler } from "./footer.mjs";

const auth = createAuthHandler();
const footer = createFooterHandler();
const port = Number(process.env.AUTH_PORT ?? 3000);
createServer((request, response) => {
  void auth(request, response, () => {
    void footer(request, response, () => {
      response.writeHead(404).end();
    });
  });
}).listen(port, "127.0.0.1", () => {
  console.log(`Studio API listening on http://127.0.0.1:${port}`);
});
