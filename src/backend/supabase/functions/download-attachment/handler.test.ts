import assert from "node:assert/strict";
import test from "node:test";
import {
  handleCors,
  handleDownload,
  MATERIAL_FILES_BUCKET,
  parseAllowedOrigins,
  type DownloadContext,
} from "./handler.ts";

const attachmentId = "12c9db21-52eb-4c1b-a4a5-b6e17c457247";
const ownerId = "28f8fe29-4c97-490b-8a8c-88f0e1b5998d";
const materialId = "a6ec9973-43c9-4824-95ed-b23c5a0ad283";
const requestId = "f9a9c324-ff70-46f0-812a-2ea12a5ad265";

function request(body: unknown = { attachment_id: attachmentId }, headers: Record<string, string> = {}) {
  return new Request("https://function.test/download-attachment", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function fixture(overrides: Record<string, unknown> = {}) {
  const row = {
    id: attachmentId,
    storage_path: `${ownerId}/${materialId}/${attachmentId}`,
    file_name: "lecture notes.pdf",
    mime_type: "application/pdf",
    size_bytes: 7,
    materials: { id: materialId, owner_id: ownerId, status: "active" },
    ...overrides,
  };
  const calls: { table?: string; columns?: string; filters: [string, unknown][]; bucket?: string; path?: string } = { filters: [] };
  const query = {
    select(columns: string) {
      calls.columns = columns;
      return this;
    },
    eq(column: string, value: unknown) {
      calls.filters.push([column, value]);
      return this;
    },
    maybeSingle: async () => ({ data: row, error: null }),
  };
  const context: any = {
    userClaims: { id: ownerId },
    supabase: { from: (table: string) => { calls.table = table; return query; } },
    supabaseAdmin: {
      storage: {
        from(bucket: string) {
          calls.bucket = bucket;
          return { download: async (path: string) => { calls.path = path; return { data: new Blob(["file123"]), error: null }; } };
        },
      },
    },
  };
  return { context, calls, row };
}

test("authorized ready attachment streams only the RLS-resolved private object", async () => {
  const { context, calls } = fixture();
  const response = await handleDownload(request(), context as DownloadContext, requestId);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "file123");
  assert.equal(calls.table, "attachments");
  assert.match(calls.columns ?? "", /storage_path.*file_name.*mime_type.*size_bytes/);
  assert.equal(calls.bucket, MATERIAL_FILES_BUCKET);
  assert.equal(calls.path, `${ownerId}/${materialId}/${attachmentId}`);
  assert.deepEqual(calls.filters, [["id", attachmentId], ["status", "ready"], ["materials.status", "active"]]);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.match(response.headers.get("content-disposition") ?? "", /filename\*=UTF-8''lecture%20notes\.pdf/);
});

test("missing row returns the same opaque 404 and never invokes admin storage", async () => {
  const { context } = fixture();
  context.supabase.from = () => ({
    select() { return this; },
    eq() { return this; },
    maybeSingle: async () => ({ data: null, error: null }),
  });
  let adminRead = false;
  context.supabaseAdmin.storage.from = () => ({ download: async () => { adminRead = true; return {}; } });

  const response = await handleDownload(request(), context as DownloadContext, requestId);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    code: "NOT_FOUND_OR_FORBIDDEN",
    message: "The attachment was not found or is unavailable.",
    request_id: requestId,
  });
  assert.equal(adminRead, false);
});

test("inactive parent material is unavailable even if a query adapter returns the row", async () => {
  const { context, calls } = fixture({ materials: { id: materialId, status: "draft" } });
  const response = await handleDownload(request(), context as DownloadContext, requestId);
  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, "NOT_FOUND_OR_FORBIDDEN");
  assert.equal(calls.path, undefined);
});

test("rejects method, invalid UUID, extra path input, and oversized bodies before querying", async () => {
  const { context } = fixture();
  let queried = false;
  context.supabase.from = () => { queried = true; throw new Error("unexpected query"); };

  const wrongMethod = await handleDownload(new Request("https://function.test", { method: "GET" }), context as DownloadContext, requestId);
  const invalidUuid = await handleDownload(request({ attachment_id: "bad" }), context as DownloadContext, requestId);
  const suppliedPath = await handleDownload(request({ attachment_id: attachmentId, storage_path: "other" }), context as DownloadContext, requestId);
  const oversized = await handleDownload(request({ attachment_id: attachmentId }, { "content-length": "2048" }), context as DownloadContext, requestId);
  const oversizedStream = await handleDownload(request("x".repeat(1100)), context as DownloadContext, requestId);
  for (const [response, status] of [
    [wrongMethod, 405],
    [invalidUuid, 400],
    [suppliedPath, 400],
    [oversized, 400],
    [oversizedStream, 400],
  ] as const) {
    assert.equal(response.status, status);
    assert.equal((await response.json()).code, "VALIDATION_ERROR");
  }
  assert.equal(queried, false);
});

test("returns a sanitized internal error without storage details", async () => {
  const { context } = fixture();
  context.supabaseAdmin.storage.from = () => ({ download: async () => ({ data: null, error: { message: "secret/path SQL token" } }) });
  const response = await handleDownload(request(), context as DownloadContext, requestId);
  assert.equal(response.status, 500);
  const body = await response.text();
  assert.equal(body.includes("secret/path"), false);
  assert.equal(body.includes("SQL"), false);
  assert.equal(body.includes("token"), false);
});

test("CORS accepts only configured origins and handles preflight", async () => {
  const origins = parseAllowedOrigins("https://app.example, http://localhost:5173, https://app.example/path");
  assert.deepEqual([...origins].sort(), ["http://localhost:5173", "https://app.example"]);
  let called = false;
  const endpoint = async () => { called = true; return new Response("ok", { headers: { "X-Request-ID": requestId } }); };
  const preflight = await handleCors(new Request("https://function.test", {
    method: "OPTIONS",
    headers: {
      origin: "https://app.example",
      "access-control-request-method": "POST",
      "access-control-request-headers": "authorization, apikey, content-type",
    },
  }), origins, endpoint, () => requestId, () => {});
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "https://app.example");
  assert.equal(called, false);

  const rejected = await handleCors(new Request("https://function.test", {
    method: "POST",
    headers: { origin: "https://evil.example" },
  }), origins, endpoint, () => requestId, () => {});
  assert.equal(rejected.status, 403);
  assert.equal(rejected.headers.get("access-control-allow-origin"), null);
  assert.equal(called, false);
});

test("validates method and JSON before invoking the authenticated handler", async () => {
  const origins = parseAllowedOrigins("https://app.example");
  let called = false;
  const endpoint = async () => { called = true; return new Response("unexpected"); };
  const wrongMethod = await handleCors(
    new Request("https://function.test", { method: "GET" }),
    origins,
    endpoint,
    () => requestId,
    () => {},
  );
  const invalidBody = await handleCors(
    request({ attachment_id: "invalid" }),
    origins,
    endpoint,
    () => requestId,
    () => {},
  );
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get("allow"), "POST, OPTIONS");
  assert.equal(invalidBody.status, 400);
  assert.equal(called, false);
});

test("requires an authenticated user and normalizes wrapper auth failures", async () => {
  const { context } = fixture();
  context.userClaims = null;
  const unauthenticated = await handleDownload(request(), context as DownloadContext, requestId);
  assert.equal(unauthenticated.status, 401);
  assert.equal((await unauthenticated.json()).code, "AUTH_REQUIRED");

  const origins = parseAllowedOrigins("https://app.example");
  const response = await handleCors(
    request(),
    origins,
    async () => Response.json({ message: "invalid jwt internals" }, { status: 401 }),
    () => requestId,
    () => {},
  );
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    code: "AUTH_REQUIRED",
    message: "Authentication is required.",
    request_id: requestId,
  });
});
