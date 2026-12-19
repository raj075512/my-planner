import fs from "node:fs";
import path from "node:path";
import { DEMO_MEDIA_DIR, isDemo } from "@/lib/demo";

// Local demo only: serves the reel files from the old planner folder, with Range support for video.
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!isDemo()) return new Response("Not found", { status: 404 });
  const rel = (await params).path.join("/");
  const file = path.resolve(DEMO_MEDIA_DIR, rel);
  if (!file.startsWith(DEMO_MEDIA_DIR + path.sep) || !fs.existsSync(file)) return new Response("Not found", { status: 404 });
  const size = fs.statSync(file).size;
  const type = file.endsWith(".mp4") ? "video/mp4" : "application/octet-stream";
  const dl: Record<string, string> = new URL(req.url).searchParams.has("download") ? { "content-disposition": `attachment; filename="${(new URL(req.url).searchParams.get("download") || "").replace(/[^\w.-]/g, "") || path.basename(file)}"` } : {};
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") ?? "");
  if (m) {
    const start = m[1] ? +m[1] : 0, end = m[2] ? Math.min(+m[2], size - 1) : size - 1;
    const stream = fs.createReadStream(file, { start, end }) as unknown as ReadableStream;
    return new Response(stream, { status: 206, headers: { "content-type": type, "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1), ...dl } });
  }
  return new Response(fs.createReadStream(file) as unknown as ReadableStream, { headers: { "content-type": type, "accept-ranges": "bytes", "content-length": String(size), ...dl } });
}
