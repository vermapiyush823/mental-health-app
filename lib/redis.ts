import Redis from "ioredis";

// Define Redis channels to prevent typos
export const REDIS_CHANNELS = {
  NEW_MESSAGE: "community:newMessage",
  DELETE_MESSAGE: "community:deleteMessage",
};

// Create Redis clients for pub/sub pattern
// We don't initialize them immediately to allow for conditional usage
let _publisher: Redis | null = null;
let _subscriber: Redis | null = null;

// Function to check if Redis is configured
export function isRedisConfigured(): boolean {
  return !!process.env.REDIS_URL;
}

// Create a Redis client with error handling
function createRedisClient(): Redis {
  if (!process.env.REDIS_URL) {
    throw new Error(
      "REDIS_URL environment variable is not defined. See instructions in redis.ts",
    );
  }

  // For local development, use a more forgiving connection setup
  const isLocalhost =
    process.env.REDIS_URL.includes("localhost") ||
    process.env.REDIS_URL.includes("127.0.0.1");

  const options = {
    enableReadyCheck: true,
    maxRetriesPerRequest: isLocalhost ? 2 : 3,
    password: process.env.REDIS_PASSWORD, // Use the password directly from env var
    retryStrategy(times: number) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
  };

  const client = new Redis(process.env.REDIS_URL, options);

  client.on("error", () => {
    /* SSE heartbeat also refreshes when Redis is offline. */
  });
  return client;
}
export function getPublisher(): Redis {
  return (_publisher ??= createRedisClient());
}
export function getSubscriber(): Redis {
  return (_subscriber ??= createRedisClient());
}
// Clean up Redis connections
export function cleanupRedisConnections(): void {
  if (_publisher) {
    _publisher.disconnect();
    _publisher = null;
  }

  if (_subscriber) {
    _subscriber.disconnect();
    _subscriber = null;
  }
}
