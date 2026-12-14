import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./db/prisma.js";

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`SIGNVERSE API listening on http://localhost:${env.port}`);
});

async function shutdown() {
  console.log("Shutting down SIGNVERSE API...");
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
