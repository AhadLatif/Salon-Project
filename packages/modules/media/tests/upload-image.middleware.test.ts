import type { AddressInfo } from 'node:net';
import { ValidationError } from '@salon/shared';
import express, { type NextFunction, type Request, type Response } from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { createUploadImageMiddleware } from '../src/api/middlewares/upload-image.middleware.js';

interface TestServer {
  baseUrl: string;
  close: () => Promise<void>;
}

async function startTestServer(maxFileSizeBytes: number): Promise<TestServer> {
  const app = express();
  app.post('/upload', createUploadImageMiddleware(maxFileSizeBytes), (req, res) => {
    res.status(200).json({
      ok: true,
      filename: req.file?.originalname ?? null,
      size: req.file?.size ?? 0,
    });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ValidationError) {
      res.status(400).json({
        code: err.code,
        message: err.message,
        details: err.details,
      });
      return;
    }
    res.status(500).json({ message: err.message });
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

describe('createUploadImageMiddleware', () => {
  let activeServer: TestServer | null = null;

  afterEach(async () => {
    if (activeServer) {
      await activeServer.close();
      activeServer = null;
    }
  });

  it('rejects non-positive maxFileSizeBytes at construction time (fail-closed)', () => {
    expect(() => createUploadImageMiddleware(0)).toThrow(/Security misconfiguration/);
    expect(() => createUploadImageMiddleware(-10)).toThrow(/Security misconfiguration/);
  });

  it('passes valid single image upload under the "file" field through to downstream handlers', async () => {
    activeServer = await startTestServer(1024);
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])]), 'logo.png');

    const res = await fetch(`${activeServer.baseUrl}/upload`, {
      method: 'POST',
      body: form,
    });
    const body = (await res.json()) as { ok: boolean; filename: string; size: number };

    expect(res.status).toBe(200);
    expect(body).toEqual({ ok: true, filename: 'logo.png', size: 4 });
  });

  it('translates Multer LIMIT_FILE_SIZE into ValidationError (400)', async () => {
    activeServer = await startTestServer(16);
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(64)]), 'oversized.png');

    const res = await fetch(`${activeServer.baseUrl}/upload`, {
      method: 'POST',
      body: form,
    });
    const body = (await res.json()) as {
      code: string;
      message: string;
      details: { code: string };
    };

    expect(res.status).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details.code).toBe('LIMIT_FILE_SIZE');
  });

  it('translates unexpected multipart field name into ValidationError (400)', async () => {
    activeServer = await startTestServer(1024);
    const form = new FormData();
    form.append('avatar', new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])]), 'logo.png');

    const res = await fetch(`${activeServer.baseUrl}/upload`, {
      method: 'POST',
      body: form,
    });
    const body = (await res.json()) as {
      code: string;
      details: { code: string };
    };

    expect(res.status).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.details.code).toBe('LIMIT_UNEXPECTED_FILE');
  });

  it('translates multiple files on the same request into ValidationError (400)', async () => {
    activeServer = await startTestServer(1024);
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array([1, 2, 3, 4])]), 'one.png');
    form.append('file', new Blob([new Uint8Array([5, 6, 7, 8])]), 'two.png');

    const res = await fetch(`${activeServer.baseUrl}/upload`, {
      method: 'POST',
      body: form,
    });
    const body = (await res.json()) as { code: string };

    expect(res.status).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
  });
});
