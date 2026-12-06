import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app";
import { connectDatabase } from "./Kambaz/Database/connection";
import { seedDatabase } from "./Kambaz/Database/seed";

await connectDatabase();
if (process.env.SEED_DATABASE === "true") await seedDatabase();
const port = Number(process.env.PORT || 4000);
const server = createApp().listen(port, "0.0.0.0", () => console.log(`Webdev server listening on port ${port}`));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => server.close(() => { void mongoose.disconnect().then(() => process.exit(0)); }));
}
