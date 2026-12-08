import { withSupabase } from "npm:@supabase/server@1.10.0";
import { handleCors, handleDownload, parseAllowedOrigins, type DownloadContext } from "./handler.ts";

const allowedOrigins = parseAllowedOrigins(Deno.env.get("WEB_APP_ORIGINS"));

const authenticatedHandler = withSupabase(
  { auth: "user", cors: "disabled" },
  (request, context) => handleDownload(
    request,
    context as DownloadContext,
    request.headers.get("X-Request-ID") ?? crypto.randomUUID(),
  ),
);

export default {
  fetch: (request: Request) => handleCors(request, allowedOrigins, authenticatedHandler),
};
