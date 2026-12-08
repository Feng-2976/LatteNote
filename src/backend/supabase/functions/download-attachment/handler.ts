export const MATERIAL_FILES_BUCKET = "material-files";

export const ERROR_MESSAGES = {
  AUTH_REQUIRED: "Authentication is required.",
  NOT_FOUND_OR_FORBIDDEN: "The attachment was not found or is unavailable.",
  VALIDATION_ERROR: "The request is invalid.",
  INTERNAL_ERROR: "The request could not be completed.",
} as const;

const MAX_REQUEST_BODY_BYTES = 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIME_TYPE_PATTERN = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i;
const VALIDATED_ATTACHMENT_ID_HEADER = "X-Validated-Attachment-ID";

type AttachmentRow = {
  id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  materials: { id: string; status: string } | { id: string; status: string }[] | null;
};

type QueryResult<T> = { data: T | null; error: unknown };

interface AttachmentQuery extends PromiseLike<QueryResult<AttachmentRow>> {
  eq(column: string, value: string): AttachmentQuery;
  maybeSingle(): PromiseLike<QueryResult<AttachmentRow>>;
}

export type DownloadContext = {
  userClaims: { id?: string } | null;
  supabase: {
    from(table: "attachments"): {
      select(columns: string): AttachmentQuery;
    };
  };
  supabaseAdmin: {
    storage: {
      from(bucket: string): {
        download(path: string): Promise<{ data: Blob | null; error: unknown }>;
      };
    };
  };
};

type ErrorCode = keyof typeof ERROR_MESSAGES;

export function jsonError(code: ErrorCode, requestId: string, status: number): Response {
  return Response.json(
    { code, message: ERROR_MESSAGES[code], request_id: requestId },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Request-ID": requestId,
      },
    },
  );
}

async function readAttachmentId(request: Request): Promise<string | null> {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") return null;

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > MAX_REQUEST_BODY_BYTES)) {
    return null;
  }

  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }

  try {
    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const payload: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return null;
    const fields = Object.keys(payload);
    if (fields.length !== 1 || fields[0] !== "attachment_id") return null;
    const attachmentId = (payload as { attachment_id?: unknown }).attachment_id;
    return typeof attachmentId === "string" && UUID_PATTERN.test(attachmentId) ? attachmentId : null;
  } catch {
    return null;
  }
}

function safeFileName(fileName: string): { fallback: string; encoded: string } {
  const normalized = fileName
    .replace(/[\\/\u0000-\u001f\u007f]/g, "_")
    .trim()
    .replace(/^[. ]+|[. ]+$/g, "") || "download";
  const fallback = normalized.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const encoded = encodeURIComponent(normalized).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return { fallback, encoded };
}

function safeMimeType(mimeType: string): string {
  return MIME_TYPE_PATTERN.test(mimeType) ? mimeType : "application/octet-stream";
}

function parentMaterial(row: AttachmentRow): AttachmentRow["materials"] {
  if (Array.isArray(row.materials)) return row.materials[0] ?? null;
  return row.materials;
}

function hasCanonicalStoragePath(path: string, materialId: string, attachmentId: string): boolean {
  const parts = path.split("/");
  return parts.length === 3 &&
    UUID_PATTERN.test(parts[0]) &&
    parts[1] === materialId &&
    parts[2] === attachmentId;
}

export async function handleDownload(
  request: Request,
  context: DownloadContext,
  requestId: string,
): Promise<Response> {
  if (request.method !== "POST") return jsonError("VALIDATION_ERROR", requestId, 405);
  if (!context.userClaims?.id) return jsonError("AUTH_REQUIRED", requestId, 401);

  const prevalidatedId = request.headers.get(VALIDATED_ATTACHMENT_ID_HEADER);
  const attachmentId = prevalidatedId && UUID_PATTERN.test(prevalidatedId)
    ? prevalidatedId
    : await readAttachmentId(request);
  if (!attachmentId) return jsonError("VALIDATION_ERROR", requestId, 400);

  let row: AttachmentRow | null;
  try {
    const result = await context.supabase
      .from("attachments")
      .select("id, storage_path, file_name, mime_type, size_bytes, materials!inner(id, status)")
      .eq("id", attachmentId)
      .eq("status", "ready")
      .eq("materials.status", "active")
      .maybeSingle();

    if (result.error) return jsonError("INTERNAL_ERROR", requestId, 500);
    row = result.data as AttachmentRow | null;
  } catch {
    return jsonError("INTERNAL_ERROR", requestId, 500);
  }

  const material = row ? parentMaterial(row) : null;
  if (!row || !material || material.status !== "active") {
    return jsonError("NOT_FOUND_OR_FORBIDDEN", requestId, 404);
  }

  if (!hasCanonicalStoragePath(row.storage_path, material.id, row.id)) {
    return jsonError("INTERNAL_ERROR", requestId, 500);
  }

  try {
    const result = await context.supabaseAdmin.storage
      .from(MATERIAL_FILES_BUCKET)
      .download(row.storage_path);
    if (result.error || !(result.data instanceof Blob) || result.data.size !== row.size_bytes) {
      return jsonError("INTERNAL_ERROR", requestId, 500);
    }

    const fileName = safeFileName(row.file_name);
    return new Response(result.data.stream(), {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="${fileName.fallback}"; filename*=UTF-8''${fileName.encoded}`,
        "Content-Length": String(result.data.size),
        "Content-Type": safeMimeType(row.mime_type),
        "X-Content-Type-Options": "nosniff",
        "X-Request-ID": requestId,
      },
    });
  } catch {
    return jsonError("INTERNAL_ERROR", requestId, 500);
  }
}

export function parseAllowedOrigins(value: string | undefined): Set<string> {
  const origins = new Set<string>();
  for (const entry of value?.split(",") ?? []) {
    const candidate = entry.trim();
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password &&
        url.pathname === "/" && !url.search && !url.hash) {
        origins.add(url.origin);
      }
    } catch {
      // Invalid entries are ignored so they cannot widen the allowlist.
    }
  }
  return origins;
}

const ALLOWED_CORS_HEADERS = new Set(["accept", "apikey", "authorization", "content-type", "x-client-info"]);

function withCorsHeaders(response: Response, origin: string | null): Response {
  const headers = new Headers(response.headers);
  headers.set("Vary", "Origin");
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Expose-Headers", "Content-Disposition, X-Request-ID");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export async function handleCors(
  request: Request,
  origins: Set<string>,
  endpoint: (request: Request) => Promise<Response>,
  createRequestId: () => string = () => crypto.randomUUID(),
  logger: (entry: Record<string, string | number>) => void = (entry) => console.info(JSON.stringify(entry)),
): Promise<Response> {
  const requestId = createRequestId();
  const startedAt = performance.now();
  const finish = async (response: Response): Promise<Response> => {
    let errorCategory: string | undefined;
    if (response.status >= 400) {
      try {
        const payload = await response.clone().json();
        if (payload && typeof payload.code === "string" && payload.code in ERROR_MESSAGES) {
          errorCategory = payload.code;
        }
      } catch {
        errorCategory = "INTERNAL_ERROR";
      }
    }
    const entry: Record<string, string | number> = {
      request_id: requestId,
      status: response.status,
      duration_ms: Math.max(0, Math.round(performance.now() - startedAt)),
    };
    if (errorCategory) entry.error_category = errorCategory;
    try {
      logger(entry);
    } catch {
      // A logging failure must not change the download response.
    }
    return response;
  };

  const origin = request.headers.get("origin");
  if (origin && !origins.has(origin)) {
    return finish(jsonError("VALIDATION_ERROR", requestId, 403));
  }

  if (request.method === "OPTIONS") {
    const requestedMethod = request.headers.get("access-control-request-method");
    const requestedHeaders = request.headers.get("access-control-request-headers");
    const headersAreAllowed = requestedHeaders?.split(",").every((header) =>
      ALLOWED_CORS_HEADERS.has(header.trim().toLowerCase())
    ) ?? true;
    if ((requestedMethod && requestedMethod.toUpperCase() !== "POST") || !headersAreAllowed) {
      return finish(withCorsHeaders(jsonError("VALIDATION_ERROR", requestId, 403), origin));
    }

    const response = new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Headers": [...ALLOWED_CORS_HEADERS].join(", "),
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Max-Age": "600",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Request-ID": requestId,
      },
    });
    return finish(withCorsHeaders(response, origin));
  }

  if (request.method !== "POST") {
    const response = jsonError("VALIDATION_ERROR", requestId, 405);
    response.headers.set("Allow", "POST, OPTIONS");
    return finish(withCorsHeaders(response, origin));
  }

  const attachmentId = await readAttachmentId(request);
  if (!attachmentId) {
    return finish(withCorsHeaders(jsonError("VALIDATION_ERROR", requestId, 400), origin));
  }

  try {
    const headers = new Headers(request.headers);
    headers.set("X-Request-ID", requestId);
    headers.set(VALIDATED_ATTACHMENT_ID_HEADER, attachmentId);
    headers.delete("content-length");
    const forwardedRequest = new Request(request.url, {
      method: "POST",
      headers,
      signal: request.signal,
    });
    const response = await endpoint(forwardedRequest);
    if (response.headers.has("X-Request-ID")) return finish(withCorsHeaders(response, origin));
    if (response.status >= 400 && response.status < 500) {
      return finish(withCorsHeaders(jsonError("AUTH_REQUIRED", requestId, 401), origin));
    }
    return finish(withCorsHeaders(jsonError("INTERNAL_ERROR", requestId, 500), origin));
  } catch {
    return finish(withCorsHeaders(jsonError("INTERNAL_ERROR", requestId, 500), origin));
  }
}
