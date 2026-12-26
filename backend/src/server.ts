
import { createServer } from "node:http";

import { connectDB } from "./shared/config/database.js";
import { connectRedis } from "./shared/config/redis.js";
import { initializeSocket } from "./shared/config/socket.js";

import app from "./app.js";

import { startEventPhotoWorker, stopEventPhotoWorker } from "./modules/event/workers/eventPhoto.worker.js";
import { eventPhotoQueue } from "./modules/event/queue/eventPhoto.queue.js";

const PORT = Number(process.env.PORT) || 5000;

const httpServer = createServer(app);

let isShuttingDown = false;

const startServer = async (): Promise<void> => {
  try {
    // 1. Connect application Redis.
    await connectRedis();
    console.log("Redis connected");

    // 2. Connect MongoDB.
    await connectDB();
    console.log("MongoDB connected");

    // 3. Initialize Socket.IO.
    initializeSocket(httpServer);

    // 4. Start background event photo indexing worker.
    startEventPhotoWorker();

    // 5. Start HTTP server.
    httpServer.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT}`);
      console.log("🔌 Socket.IO server initialized");
      console.log("🤖 Event photo indexing worker initialized");
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exitCode = 1;
  }
};

// Graceful shutdown
const shutdown = async (signal: string): Promise<void> => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(`\n${signal} received. Shutting down gracefully...`);

  try {
    // 1. Stop accepting new HTTP connections.
    if (httpServer.listening) {
      await new Promise<void>((resolve, reject) => {
        httpServer.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }

    // 2. Stop processing background jobs.
    await stopEventPhotoWorker();

    // 3. Close the BullMQ producer queue.
    await eventPhotoQueue.close();

    console.log("Server shutdown completed");
  } catch (error) {
    console.error("Error during shutdown:", error);
    process.exitCode = 1;
  }
};

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

void startServer();
