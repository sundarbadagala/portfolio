const Redis = require("ioredis");
require("dotenv").config();

// In-memory fallback map in case Redis server is temporarily unreachable
const memoryStore = new Map();

let redisClient = null;
let isRedisConnected = false;

try {
  const rawUrl = process.env.REDIS_URL;
  const redisUrl = rawUrl ? rawUrl.trim() : null;

  const redisOptions = {
    connectTimeout: 10000,
    enableReadyCheck: true,
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      // Reconnect with exponential backoff capped at 3 seconds
      return Math.min(times * 200, 3000);
    }
  };

  if (redisUrl) {
    redisClient = new Redis(redisUrl, redisOptions);
  } else {
    redisClient = new Redis({
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: process.env.REDIS_PORT ? Number(process.env.REDIS_PORT) : 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      ...redisOptions
    });
  }

  redisClient.on("connect", () => {
    console.log("🔄 Redis connection initiated...");
  });

  redisClient.on("ready", () => {
    isRedisConnected = true;
    console.log("✅ Connected to Redis successfully and ready");
  });

  redisClient.on("reconnecting", () => {
    console.log("🔄 Reconnecting to Redis...");
  });

  redisClient.on("error", (err) => {
    isRedisConnected = false;
    console.warn("⚠️  Redis client warning/error:", err.message);
  });

  redisClient.on("close", () => {
    isRedisConnected = false;
  });
} catch (err) {
  console.warn("⚠️  Failed to initialize Redis client. Using in-memory fallback:", err.message);
}

/**
 * Safely serialize data for Redis storage.
 * Objects and arrays are JSON-stringified.
 */
function serialize(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

/**
 * Safely parse data retrieved from Redis.
 * Parses JSON if valid, otherwise returns the raw string value.
 */
function deserialize(value) {
  if (value === null || value === undefined) return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

/**
 * Store a key-value pair in Redis (with in-memory fallback).
 * Accepts strings, objects, arrays, numbers, and booleans.
 *
 * @param {string} key - Cache key
 * @param {*} data - Value to store (objects/arrays will be JSON-stringified)
 * @param {number|null} [ttlSeconds=null] - Expiration time in seconds (optional)
 * @returns {Promise<boolean>}
 */
async function setRedis(key, data, ttlSeconds = null) {
  if (!key) return false;
  const serialized = serialize(data);

  if (redisClient && redisClient.status === "ready") {
    try {
      if (ttlSeconds && Number(ttlSeconds) > 0) {
        await redisClient.set(key, serialized, "EX", Number(ttlSeconds));
      } else {
        await redisClient.set(key, serialized);
      }
      memoryStore.delete(key);
      return true;
    } catch (err) {
      console.warn("Redis SET failed, falling back to memory store:", err.message);
    }
  }

  // Memory fallback with TTL
  memoryStore.set(key, {
    data: typeof data === "object" && data !== null ? JSON.parse(JSON.stringify(data)) : data,
    expiresAt: ttlSeconds && Number(ttlSeconds) > 0 ? Date.now() + Number(ttlSeconds) * 1000 : null
  });

  return true;
}

/**
 * Retrieve a value from Redis (with in-memory fallback).
 * Automatically parses JSON objects/arrays unless options.raw is true.
 *
 * @param {string} key - Cache key
 * @param {object|boolean} [options={}] - Options object or boolean for { raw: true }
 * @param {boolean} [options.raw=false] - If true, returns unparsed string
 * @returns {Promise<*|null>}
 */
async function getRedis(key, options = {}) {
  if (!key) return null;
  const { raw = false } = typeof options === "boolean" ? { raw: options } : options;

  if (redisClient && redisClient.status === "ready") {
    try {
      const val = await redisClient.get(key);
      if (val !== null && val !== undefined) {
        return raw ? val : deserialize(val);
      }
    } catch (err) {
      console.warn("Redis GET failed, checking memory fallback:", err.message);
    }
  }

  // Memory fallback check
  const item = memoryStore.get(key);
  if (item) {
    if (item.expiresAt && Date.now() > item.expiresAt) {
      memoryStore.delete(key);
      return null;
    }
    return raw && typeof item.data === "object" ? JSON.stringify(item.data) : item.data;
  }

  return null;
}

/**
 * Delete one or more keys from Redis (and in-memory fallback).
 * Accepts a single key, an array of keys, or multiple key arguments.
 *
 * @param {...(string|string[])} keys - Key(s) to delete
 * @returns {Promise<boolean>}
 */
async function deleteRedis(...keys) {
  const flattened = keys.flat().filter(Boolean);
  if (flattened.length === 0) return false;

  if (redisClient && redisClient.status === "ready") {
    try {
      await redisClient.del(...flattened);
    } catch (err) {
      console.warn("Redis DEL failed, removing from memory store:", err.message);
    }
  }

  for (const k of flattened) {
    memoryStore.delete(k);
  }
  return true;
}

/**
 * Check if a key exists in Redis (with in-memory fallback).
 *
 * @param {string} key
 * @returns {Promise<boolean>}
 */
async function existsRedis(key) {
  if (!key) return false;

  if (redisClient && redisClient.status === "ready") {
    try {
      const res = await redisClient.exists(key);
      return res === 1;
    } catch (err) {
      console.warn("Redis EXISTS failed, checking memory fallback:", err.message);
    }
  }

  const item = memoryStore.get(key);
  if (item) {
    if (item.expiresAt && Date.now() > item.expiresAt) {
      memoryStore.delete(key);
      return false;
    }
    return true;
  }
  return false;
}

/**
 * Set expiration (TTL in seconds) on an existing key.
 *
 * @param {string} key
 * @param {number} ttlSeconds
 * @returns {Promise<boolean>}
 */
async function expireRedis(key, ttlSeconds) {
  if (!key || !ttlSeconds) return false;

  if (redisClient && redisClient.status === "ready") {
    try {
      const res = await redisClient.expire(key, Number(ttlSeconds));
      return res === 1;
    } catch (err) {
      console.warn("Redis EXPIRE failed, updating memory fallback:", err.message);
    }
  }

  const item = memoryStore.get(key);
  if (item) {
    item.expiresAt = Date.now() + Number(ttlSeconds) * 1000;
    return true;
  }
  return false;
}

/**
 * Get remaining TTL of a key in seconds.
 * Returns -1 if key exists without TTL, -2 if key does not exist.
 *
 * @param {string} key
 * @returns {Promise<number>}
 */
async function ttlRedis(key) {
  if (!key) return -2;

  if (redisClient && redisClient.status === "ready") {
    try {
      return await redisClient.ttl(key);
    } catch (err) {
      console.warn("Redis TTL failed, checking memory fallback:", err.message);
    }
  }

  const item = memoryStore.get(key);
  if (item) {
    if (!item.expiresAt) return -1;
    const remaining = Math.round((item.expiresAt - Date.now()) / 1000);
    if (remaining <= 0) {
      memoryStore.delete(key);
      return -2;
    }
    return remaining;
  }
  return -2;
}

/**
 * Find all keys matching pattern in Redis (or in memory fallback).
 *
 * @param {string} [pattern="*"]
 * @returns {Promise<string[]>}
 */
async function keysRedis(pattern = "*") {
  if (redisClient && redisClient.status === "ready") {
    try {
      return await redisClient.keys(pattern);
    } catch (err) {
      console.warn("Redis KEYS failed, checking memory fallback:", err.message);
    }
  }

  const now = Date.now();
  const validKeys = [];
  for (const [k, v] of memoryStore.entries()) {
    if (v.expiresAt && now > v.expiresAt) {
      memoryStore.delete(k);
    } else {
      validKeys.push(k);
    }
  }
  return validKeys;
}

// Backward compatibility wrappers for test feature
async function setTest(testId, data, ttlSeconds = 7200) {
  return setRedis(`test:${testId}`, data, ttlSeconds);
}

async function getTest(testId) {
  return getRedis(`test:${testId}`);
}

async function deleteTest(testId) {
  return deleteRedis(`test:${testId}`);
}

module.exports = {
  redisClient,
  // Generalized Redis methods
  setRedis,
  getRedis,
  deleteRedis,
  delRedis: deleteRedis,
  existsRedis,
  expireRedis,
  ttlRedis,
  keysRedis,
  isRedisConnected: () => isRedisConnected && redisClient?.status === "ready",

  // Backward compatibility
  setTest,
  getTest,
  deleteTest
};
