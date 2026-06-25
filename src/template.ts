import { gunzipSync, gzipSync } from "zlib";

/*
 To avoid needing a database, templates are encoded directly into the URL.
 The template is a JSON array of strings, which is then gzipped and base64-encoded.
 To be URL-safe, the base64 is modified to use - and _ instead of + and /, and the padding = is removed.
*/

export function decodeTemplate(token: string): string[] {
  const b64 = token
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(token.length + (4 - token.length % 4) % 4, "=");

  const gz = Buffer.from(b64, "base64");
  const json = gunzipSync(gz).toString("utf8");
  return JSON.parse(json) as string[];
}

export function encodeTemplate(entries: string[]): string {
  const json = JSON.stringify(entries, null, 2);
  const gzipped = gzipSync(json);
  const b64 = gzipped.toString("base64");

  const safeBase64 =
    b64.replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  return safeBase64;
}