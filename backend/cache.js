const Redis = require("ioredis");
const { createHash } = require("node:crypto");

function connectCache(url) {
  if (!url) return null;
  const client = new Redis(url, {
    enableOfflineQueue: false, maxRetriesPerRequest: 0,
    commandTimeout: 500, connectTimeout: 1500,
    retryStrategy: n => Math.min(30000, n * 1000),
  });
  client.on("error", () => console.warn("Redis unavailable, bypassing cache"));
  return client;
}

function createCache(client) {
  const pending = new Map();
  return async function cached(inputs, ttl, schema, generate) {
    const key = "prep:v1:" + createHash("sha256").update(JSON.stringify(inputs)).digest("hex");
    if (pending.has(key)) return pending.get(key);
    const run = async () => {
      if (client?.status === "ready") {
        try {
          const hit = await client.get(key);
          if (hit) return schema.parse(JSON.parse(hit));
        } catch { /* Invalid or unavailable entries are misses. */ }
      }
      const data = schema.parse(await generate());
      if (client?.status === "ready") {
        await client.set(key, JSON.stringify(data), "EX", ttl).catch(() => {});
      }
      return data;
    };
    pending.set(key, run().finally(() => pending.delete(key)));
    return pending.get(key);
  };
}
module.exports = { createCache, connectCache };
