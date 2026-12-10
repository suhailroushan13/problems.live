import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";

// Pages use ISR (`export const revalidate`) and Server Actions call
// revalidatePath, so the Worker needs a persistent incremental cache (KV; R2 is not enabled on the account),
// a tag cache for on-demand revalidation (D1) and a queue for time-based
// revalidation (Durable Object). See https://opennext.js.org/cloudflare/caching
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  tagCache: d1NextTagCache,
  queue: doQueue,
});
