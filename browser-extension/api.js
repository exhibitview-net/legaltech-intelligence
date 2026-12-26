// Small client for the public, read-only ExhibitView legaltech MCP endpoint.
// It sends one JSON-RPC 2.0 "tools/call" request per lookup. No cookies,
// no identifiers and nothing about the user's browsing is sent, only the
// search terms or the domain the user is looking up.
"use strict";

const EV_ORIGIN = "https://mcp.exhibitview.net";
const EV_ENDPOINT = EV_ORIGIN + "/public/mcp";

class EvApiError extends Error {
  constructor(message, kind) {
    super(message);
    this.kind = kind; // "network" | "server" | "tool"
  }
}

let evRequestId = 0;

async function evCallTool(name, args, signal) {
  evRequestId += 1;
  let response;
  try {
    response = await fetch(EV_ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream"
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: evRequestId,
        method: "tools/call",
        params: { name, arguments: args }
      }),
      credentials: "omit",
      cache: "no-store",
      signal
    });
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    throw new EvApiError("Could not reach the ExhibitView data service.", "network");
  }

  if (!response.ok) {
    throw new EvApiError("The data service answered with an error (" + response.status + ").", "server");
  }

  const payload = await evReadPayload(response);
  if (payload.error) {
    throw new EvApiError(payload.error.message || "The data service returned an error.", "server");
  }
  const result = payload.result || {};
  if (result.structuredContent && typeof result.structuredContent === "object") {
    if (result.isError) throw new EvApiError("The lookup could not be completed.", "tool");
    return result.structuredContent;
  }
  const textPart = (result.content || []).find((part) => part && part.type === "text");
  if (!textPart) throw new EvApiError("The data service returned an empty answer.", "server");
  if (result.isError) throw new EvApiError(String(textPart.text).slice(0, 200), "tool");
  try {
    return JSON.parse(textPart.text);
  } catch (err) {
    throw new EvApiError("The data service returned an answer this version cannot read.", "server");
  }
}

// The endpoint answers with plain JSON. If it ever streams (text/event-stream),
// read the last "data:" line that carries the JSON-RPC response.
async function evReadPayload(response) {
  const type = response.headers.get("content-type") || "";
  if (type.includes("text/event-stream")) {
    const text = await response.text();
    const lines = text.split(/\r?\n/).filter((line) => line.startsWith("data:"));
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      try {
        const parsed = JSON.parse(lines[i].slice(5).trim());
        if (parsed && (parsed.result || parsed.error)) return parsed;
      } catch (err) {
        // keep looking
      }
    }
    throw new EvApiError("The data service returned an answer this version cannot read.", "server");
  }
  return response.json();
}

function evSearchDeals(args, signal) {
  return evCallTool("search_transactions", args, signal);
}

function evSearchEvents(args, signal) {
  return evCallTool("search_events", args, signal);
}
