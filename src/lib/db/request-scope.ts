import mongoose, { type Connection, type Model } from "mongoose";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Cloudflare Workers cannot reuse a socket opened while serving one request
 * from another request (the second request hangs and is cancelled). So on
 * Workers a connection is opened per request, keyed by the request's
 * ExecutionContext, and `@/models` resolves each model against it. Everywhere
 * else (Vercel, `next dev`, scripts) nothing here is active and the
 * process-wide cached default connection in `./mongoose` is used unchanged.
 *
 * Kept free of `server-only` so the tsx scripts can still import `@/models`.
 */
export const IS_WORKERS =
  typeof navigator !== "undefined" &&
  navigator.userAgent === "Cloudflare-Workers";

const requestConnections = new WeakMap<object, Connection>();

/** This request's connection on Workers; `null` everywhere else. */
export function requestConnection(): Connection | null {
  if (!IS_WORKERS) return null;
  let ctx: object;
  try {
    ctx = getCloudflareContext().ctx;
  } catch {
    return null;
  }
  let conn = requestConnections.get(ctx);
  if (!conn) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("Missing required environment variable: MONGODB_URI.");
    conn = mongoose.createConnection(uri, {
      dbName: process.env.MONGODB_DB ?? "problems_live",
      maxPoolSize: 1,
      // Indexes are managed explicitly (`npm run db:indexes`).
      autoIndex: false,
      autoCreate: false,
      serverSelectionTimeoutMS: 10_000,
      socketTimeoutMS: 45_000,
      retryWrites: true,
    });
    // Don't let finished requests' connections pile up in mongoose's registry.
    const index = mongoose.connections.indexOf(conn);
    if (index >= 0) mongoose.connections.splice(index, 1);
    const created = conn;
    created.asPromise().catch(() => {
      if (requestConnections.get(ctx) === created) requestConnections.delete(ctx);
    });
    requestConnections.set(ctx, conn);
  }
  return conn;
}

/**
 * The model to run a query with: `base` itself off Workers, or its copy on
 * this request's connection. Every registered schema is copied over so
 * `populate()` can resolve its refs on the same connection.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any model type
function boundModel<M extends Model<any>>(base: M): M {
  const conn = requestConnection();
  if (!conn) return base;
  for (const [name, model] of Object.entries(mongoose.models)) {
    if (!conn.models[name]) conn.model(name, model.schema);
  }
  return conn.models[base.modelName] as M;
}

/**
 * Wraps a model so property access and `new` go through `boundModel`. Off
 * Workers it returns the model itself, so behaviour there is unchanged.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any model type
export function requestScopedModel<M extends Model<any>>(base: M): M {
  if (!IS_WORKERS) return base;
  return new Proxy(base, {
    get(_target, prop) {
      const model = boundModel(base);
      const value = Reflect.get(model, prop, model);
      return typeof value === "function" && prop !== "prototype"
        ? value.bind(model)
        : value;
    },
    construct(_target, args) {
      return Reflect.construct(boundModel(base), args);
    },
  });
}
