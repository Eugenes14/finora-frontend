import "dotenv/config";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL belum diatur.");

const pool = new Pool({ connectionString: databaseUrl });
try {
  const schema = await readFile(fileURLToPath(new URL("../schema.sql", import.meta.url)), "utf8");
  await pool.query(schema);
  console.log("Skema Finora berhasil diterapkan.");
} finally {
  await pool.end();
}