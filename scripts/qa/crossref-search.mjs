// Loopback search gateway for the synthetic research scenario in live-provider QA.
import { createServer } from "node:http";

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/") {
    response.writeHead(404).end();
    return;
  }
  let body = "";
  try {
    for await (const chunk of request) {
      body += chunk;
      if (body.length > 8192) {
        response.writeHead(413).end();
        return;
      }
    }
    const query = JSON.parse(body).query;
    if (typeof query !== "string" || !query.trim() || query.length > 2000) {
      response.writeHead(400).end();
      return;
    }
    const url = new URL("https://api.crossref.org/works");
    url.search = new URLSearchParams({ "query.bibliographic": query, rows:"3", select:"title,publisher,URL" }).toString();
    const upstream = await fetch(url, { signal: AbortSignal.timeout(4500), headers: { "user-agent":"Astraloom-Staging-QA/1.0" } });
    if (!upstream.ok) throw new Error();
    const { message } = await upstream.json();
    const results = message.items.filter(item => item.title?.[0] && item.URL).map(item => ({
      title: item.title[0], url: item.URL, summary: [item.title[0], item.publisher].filter(Boolean).join(" · "),
      limitations: ["Bibliographic metadata only."],
    }));
    response.writeHead(200, {"content-type":"application/json"}).end(JSON.stringify({results}));
  } catch {
    response.writeHead(503).end();
  }
});
server.listen(31912, "127.0.0.1", () => console.log("Crossref staging gateway listening on 127.0.0.1:31912"));
