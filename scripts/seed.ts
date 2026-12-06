import "dotenv/config";
import mongoose from "mongoose";
import { connectDatabase } from "../Kambaz/Database/connection";
import { seedDatabase } from "../Kambaz/Database/seed";
try {
  await connectDatabase();
  await seedDatabase();
  console.log("Chapter 6 seed data is ready.");
} finally {
  await mongoose.disconnect();
}
