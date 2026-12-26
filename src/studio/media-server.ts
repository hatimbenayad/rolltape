import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

export interface LocalMediaServer {
  baseUrl: string;
  registerFile: (routeName: string, absoluteFilePath: string) => string;
  close: () => Promise<void>;
}

const MIME_MAP: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
};

export async function startLocalMediaServer(): Promise<LocalMediaServer> {
  const routes = new Map<string, string>();

  const server = http.createServer(async (req, res) => {
    const reqPath = (req.url ?? "/").split("?")[0] ?? "/";
    const filePath = routes.get(reqPath);
    if (!filePath) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    try {
      const info = await stat(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_MAP[ext] ?? "application/octet-stream";
      const range = req.headers.range;

      if (range) {
        const match = range.match(/bytes=(\d*)-(\d*)/);
        const start = match?.[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match?.[2] ? Number.parseInt(match[2], 10) : info.size - 1;
        const safeEnd = Math.min(end, info.size - 1);
        const chunkSize = safeEnd - start + 1;

        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${safeEnd}/${info.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": chunkSize,
          "Content-Type": contentType,
          "Access-Control-Allow-Origin": "*",
        });
        createReadStream(filePath, { start, end: safeEnd }).pipe(res);
      } else {
        res.writeHead(200, {
          "Content-Length": info.size,
          "Accept-Ranges": "bytes",
          "Content-Type": contentType,
          "Access-Control-Allow-Origin": "*",
        });
        createReadStream(filePath).pipe(res);
      }
    } catch {
      res.writeHead(500);
      res.end("Failed reading media asset");
    }
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    registerFile(routeName: string, absoluteFilePath: string): string {
      const normalizedRoute = routeName.startsWith("/") ? routeName : `/${routeName}`;
      routes.set(normalizedRoute, path.resolve(absoluteFilePath));
      return `${baseUrl}${normalizedRoute}`;
    },
    async close(): Promise<void> {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}
