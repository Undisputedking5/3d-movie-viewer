import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

/**
 * Tiny JSON-file user store so the app runs with zero setup.
 * Swap this module for Prisma/Postgres (or Django) before real deployment:
 * serverless hosts have read-only or ephemeral disks.
 */

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  createdAt: string;
}

export interface SavedPick {
  id: string;
  hallId: string;
  seats: string[];
  date: string;
  time: string | null;
  movieId: string | null;
  url: string;
  savedAt: string;
}

interface Db {
  users: UserRecord[];
  picks: Record<string, SavedPick[]>;
}

const PRIMARY = process.env.VITI_DB_FILE ?? join(process.cwd(), "data", "users.local.json");
const FALLBACK = join(tmpdir(), "viti254-users.json");
let filePath = PRIMARY;

function load(): Db {
  for (const p of [filePath, FALLBACK]) {
    if (existsSync(/*turbopackIgnore: true*/ p)) {
      try {
        return JSON.parse(readFileSync(/*turbopackIgnore: true*/ p, "utf8")) as Db;
      } catch {
        /* corrupt file: start fresh */
      }
    }
  }
  return { users: [], picks: {} };
}

function save(db: Db) {
  try {
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(db, null, 2));
  } catch {
    filePath = FALLBACK; // read-only disk (e.g. serverless): keep working in /tmp
    writeFileSync(/*turbopackIgnore: true*/ filePath, JSON.stringify(db, null, 2));
  }
}

const DEMO = { email: "demo@viti254.app", password: "viti254demo", name: "Demo Moviegoer" };

/** A demo account exists in development so the login flow can be tried instantly. */
function ensureDemo(db: Db) {
  if (process.env.NODE_ENV === "production" && process.env.VITI_DEMO_USER !== "on") return;
  if (db.users.some((u) => u.email === DEMO.email)) return;
  db.users.push({
    id: randomUUID(),
    email: DEMO.email,
    name: DEMO.name,
    passwordHash: bcrypt.hashSync(DEMO.password, 10),
    createdAt: new Date().toISOString(),
  });
  save(db);
}

const normalise = (email: string) => email.trim().toLowerCase();

export async function verifyUser(email: string, password: string): Promise<UserRecord | null> {
  const db = load();
  ensureDemo(db);
  const user = db.users.find((u) => u.email === normalise(email));
  if (!user?.passwordHash) return null;
  return (await bcrypt.compare(password, user.passwordHash)) ? user : null;
}

export async function createUser(email: string, password: string, name: string) {
  const db = load();
  const e = normalise(email);
  if (db.users.some((u) => u.email === e)) return { error: "An account with that email already exists." as const };
  const user: UserRecord = {
    id: randomUUID(),
    email: e,
    name: name.trim() || e.split("@")[0],
    passwordHash: await bcrypt.hash(password, 10),
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  save(db);
  return { user };
}

export function listPicks(userId: string): SavedPick[] {
  return (load().picks[userId] ?? []).slice().sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function addPick(userId: string, pick: Omit<SavedPick, "id" | "savedAt">): SavedPick {
  const db = load();
  const record = { ...pick, id: randomUUID(), savedAt: new Date().toISOString() };
  db.picks[userId] = [record, ...(db.picks[userId] ?? [])].slice(0, 50);
  save(db);
  return record;
}

export function removePick(userId: string, id: string) {
  const db = load();
  db.picks[userId] = (db.picks[userId] ?? []).filter((p) => p.id !== id);
  save(db);
}

export const DEMO_ACCOUNT = process.env.NODE_ENV === "production" && process.env.VITI_DEMO_USER !== "on" ? null : DEMO;
