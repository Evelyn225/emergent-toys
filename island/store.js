// Where the live island is kept between requests. Two backends with the same
// small interface, both with conditional writes so two ticks can never run
// over each other:
//
//   read(key)                     -> { text, etag } | null
//   write(key, text, { ifMatch }) -> etag   (throws StoreConflict on mismatch)
//
// Vercel Blob (private) when the project has a Blob store connected; a local
// folder otherwise, for `npm start` and tests.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class StoreConflict extends Error {}

export async function makeStore() {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return blobStore();
  if (process.env.VERCEL) {
    throw new Error('Bitrot Island needs a Vercel Blob store: create one under Storage and connect it to this project.');
  }
  return fileStore(process.env.BITROT_DIR || path.join(process.cwd(), 'island-runs', 'site'));
}

export async function blobStore() {
  const { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } = await import('@vercel/blob');
  return {
    kind: 'blob',
    async read(key) {
      // The ETag for conditional writes comes from head(), the same API that
      // put() answers from. The one on a get() response is a download header
      // in a different form, and put() rejects it as a mismatch. head() goes
      // first: if the blob changes before get(), the content is newer than
      // the ETag and the next conditional write fails safely.
      let meta;
      try {
        meta = await head(key);
      } catch (err) {
        if (err instanceof BlobNotFoundError) return null;
        throw err;
      }
      const r = await get(key, { access: 'private', useCache: false });
      if (!r || r.statusCode !== 200) return null;
      return { text: await new Response(r.stream).text(), etag: meta.etag };
    },
    async write(key, text, { ifMatch } = {}) {
      try {
        const r = await put(key, text, {
          access: 'private',
          addRandomSuffix: false,
          allowOverwrite: true,
          contentType: 'application/json',
          ...(ifMatch ? { ifMatch } : {}),
        });
        return r.etag;
      } catch (err) {
        if (err instanceof BlobPreconditionFailedError) throw new StoreConflict('the island changed underneath this request');
        throw err;
      }
    },
  };
}

export function fileStore(dir) {
  const file = (key) => path.join(dir, key.replace(/[^a-zA-Z0-9._/-]/g, '_'));
  const tag = (text) => crypto.createHash('sha1').update(text).digest('hex');
  return {
    kind: 'file',
    async read(key) {
      const f = file(key);
      if (!fs.existsSync(f)) return null;
      const text = fs.readFileSync(f, 'utf8');
      return { text, etag: tag(text) };
    },
    async write(key, text, { ifMatch } = {}) {
      const f = file(key);
      if (ifMatch) {
        const cur = fs.existsSync(f) ? tag(fs.readFileSync(f, 'utf8')) : null;
        if (cur !== ifMatch) throw new StoreConflict('the island changed underneath this request');
      }
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, text);
      return tag(text);
    },
  };
}
