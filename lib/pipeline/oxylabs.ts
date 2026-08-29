import "server-only";

const OXYLABS_ENDPOINT = "https://realtime.oxylabs.io/v1/queries";
const REQUEST_TIMEOUT_MS = 180_000;

export async function scrapePage(url: string): Promise<string> {
  const username = process.env.OXY_WSA_USERNAME;
  const password = process.env.OXY_WSA_PASSWORD;
  if (!username || !password) {
    throw new Error("Missing OXY_WSA_USERNAME or OXY_WSA_PASSWORD");
  }

  const credentials = Buffer.from(`${username}:${password}`).toString("base64");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(OXYLABS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${credentials}`,
      },
      body: JSON.stringify({ source: "universal", url, render: "html" }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    throw new Error(`Oxylabs request failed with ${res.status} for ${url}`);
  }

  const json = await res.json();
  const result = json?.results?.[0];
  const statusCode = result?.status_code;
  if (typeof statusCode === "number" && (statusCode < 200 || statusCode >= 300)) {
    throw new Error(`Target site returned ${statusCode} for ${url}`);
  }

  const content = result?.content;
  if (typeof content !== "string" || content.length === 0) {
    throw new Error(`Oxylabs returned empty content for ${url}`);
  }
  return content;
}
