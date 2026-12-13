import { DatabaseSync } from "node:sqlite";
import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
let instance: DatabaseSync | undefined;
export function db() {
  if (instance) return instance;
  const path = process.env.DATABASE_PATH || "./data/playtalk.sqlite";
  if (path !== ":memory:") {
    mkdirSync(dirname(resolve(/*turbopackIgnore: true*/ path)), {
      recursive: true,
      mode: 0o700,
    });
    if (existsSync(/*turbopackIgnore: true*/ path)) chmodSync(path, 0o600);
  }
  instance = new DatabaseSync(path);
  if (path !== ":memory:") chmodSync(path, 0o600);
  instance.exec(
    "PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE;",
  );
  try {
    const version = instance.prepare("PRAGMA user_version").get() as {
      user_version: number;
    };
    if (version.user_version > 9) {
      throw new Error(
        "Database schema is newer than this app; use a compatible build.",
      );
    }
    instance.exec(`
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT, locale TEXT NOT NULL DEFAULT 'es-ES', prefs TEXT NOT NULL DEFAULT '{}', customer TEXT UNIQUE, deletion_requested INTEGER);
 CREATE TABLE IF NOT EXISTS accounts(user_id TEXT PRIMARY KEY REFERENCES users(id),email TEXT NOT NULL UNIQUE,salt TEXT NOT NULL,digest TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS story_runs(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),story TEXT NOT NULL,locale TEXT NOT NULL,canonical INTEGER NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS canonical_run ON story_runs(user_id,story,locale) WHERE canonical=1;
 CREATE TABLE IF NOT EXISTS plays(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),edition TEXT NOT NULL,content_version INTEGER NOT NULL,story_run TEXT NOT NULL REFERENCES story_runs(id),node INTEGER NOT NULL DEFAULT -1,version INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL DEFAULT '{}',support INTEGER NOT NULL DEFAULT 0,misses INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'active',updated INTEGER NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS active_play ON plays(user_id,edition,story_run) WHERE status='active';
 CREATE TABLE IF NOT EXISTS requests(user_id TEXT NOT NULL,request_id TEXT NOT NULL,hash TEXT NOT NULL,response TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(user_id,request_id));
 CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,play_id TEXT NOT NULL,task TEXT NOT NULL,locale TEXT NOT NULL,skill TEXT NOT NULL,outcome TEXT NOT NULL,modality TEXT NOT NULL,support INTEGER NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS completions(user_id TEXT NOT NULL,edition TEXT NOT NULL,play_id TEXT NOT NULL,completed INTEGER NOT NULL,PRIMARY KEY(user_id,edition));
 CREATE TABLE IF NOT EXISTS vocab(user_id TEXT NOT NULL,locale TEXT NOT NULL,item TEXT NOT NULL,phrase TEXT NOT NULL,prompt TEXT NOT NULL,due INTEGER NOT NULL,stage INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(user_id,item));
 CREATE TABLE IF NOT EXISTS review_sessions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,task TEXT NOT NULL,support INTEGER NOT NULL DEFAULT 0,done INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS subscriptions(user_id TEXT PRIMARY KEY,subscription_id TEXT UNIQUE NOT NULL,customer TEXT NOT NULL,status TEXT NOT NULL,start_at INTEGER NOT NULL,end_at INTEGER NOT NULL,synced_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS reservations(play_id TEXT PRIMARY KEY,user_id TEXT NOT NULL,period TEXT NOT NULL,price INTEGER NOT NULL,consent INTEGER NOT NULL,expires INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'reserved');
 CREATE UNIQUE INDEX IF NOT EXISTS one_reservation ON reservations(user_id) WHERE status='reserved';
 CREATE TABLE IF NOT EXISTS ledger(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,edition TEXT NOT NULL,period TEXT NOT NULL,customer TEXT NOT NULL,price INTEGER NOT NULL,created INTEGER NOT NULL,UNIQUE(user_id,edition));
 CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY REFERENCES ledger(id),status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,error TEXT);
 CREATE TABLE IF NOT EXISTS inbox(id TEXT PRIMARY KEY,status TEXT NOT NULL,received INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS inbox_jobs(id TEXT PRIMARY KEY REFERENCES inbox(id),customer TEXT,charge TEXT,event_type TEXT,attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,lease_token TEXT,error TEXT);
 INSERT OR IGNORE INTO inbox_jobs(id) SELECT id FROM inbox WHERE status='pending';
 CREATE TABLE IF NOT EXISTS checkouts(user_id TEXT PRIMARY KEY,attempt TEXT NOT NULL,url TEXT,session_id TEXT,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS billing_locks(user_id TEXT PRIMARY KEY,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS france_runs(user_id TEXT PRIMARY KEY REFERENCES users(id),id TEXT NOT NULL UNIQUE,step INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS credit_entries(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),delta INTEGER NOT NULL,kind TEXT NOT NULL,reference TEXT NOT NULL UNIQUE,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS credit_purchases(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),session_id TEXT UNIQUE,url TEXT,expires INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending',credits INTEGER NOT NULL DEFAULT 0,synced_at INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS credit_purchase_owner ON credit_purchases(user_id,created);
 CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),locale TEXT NOT NULL,topic TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS conversation_turns(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),conversation_id TEXT NOT NULL REFERENCES conversations(id),hash TEXT NOT NULL,text TEXT NOT NULL,modality TEXT NOT NULL,reply TEXT,status TEXT NOT NULL,lease_token TEXT,lease_until INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL);
 CREATE UNIQUE INDEX IF NOT EXISTS one_ai_reply ON conversation_turns(user_id) WHERE status='pending';
 CREATE TABLE IF NOT EXISTS mission_offers(slug TEXT PRIMARY KEY,title TEXT NOT NULL,goal TEXT NOT NULL,amount INTEGER NOT NULL,currency TEXT NOT NULL,days INTEGER NOT NULL,reward INTEGER NOT NULL,checkpoints TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS mission_orders(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),slug TEXT NOT NULL REFERENCES mission_offers(slug),amount INTEGER NOT NULL,currency TEXT NOT NULL,applied INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'pending',session_id TEXT UNIQUE,url TEXT,expires INTEGER NOT NULL,payment_intent TEXT UNIQUE,waiver_at INTEGER,waiver_text TEXT,waiver_version TEXT,paid_at INTEGER,email TEXT,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS enrollments(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),slug TEXT NOT NULL,order_id TEXT NOT NULL UNIQUE REFERENCES mission_orders(id),starts INTEGER NOT NULL,deadline INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'active',completed INTEGER,reward_issued INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS mission_wallet_entries(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),amount INTEGER NOT NULL,remaining INTEGER NOT NULL DEFAULT 0,currency TEXT NOT NULL,reason TEXT NOT NULL,ref TEXT NOT NULL UNIQUE,expires INTEGER,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS mission_wallet_allocations(order_id TEXT NOT NULL REFERENCES mission_orders(id),entry_id TEXT NOT NULL REFERENCES mission_wallet_entries(id),amount INTEGER NOT NULL,PRIMARY KEY(order_id,entry_id));
 CREATE TABLE IF NOT EXISTS mission_confirmations(order_id TEXT PRIMARY KEY REFERENCES mission_orders(id),receipt TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'local_preview');
 CREATE TABLE IF NOT EXISTS mission_gift_viewers(user_id TEXT NOT NULL REFERENCES users(id),order_id TEXT NOT NULL REFERENCES mission_orders(id),PRIMARY KEY(user_id,order_id));
 CREATE TABLE IF NOT EXISTS mission_access(user_id TEXT NOT NULL REFERENCES users(id),order_id TEXT NOT NULL REFERENCES mission_orders(id),PRIMARY KEY(user_id,order_id));
 CREATE TABLE IF NOT EXISTS mission_customers(user_id TEXT NOT NULL REFERENCES users(id),customer TEXT NOT NULL,email TEXT,PRIMARY KEY(user_id,customer));
 CREATE TABLE IF NOT EXISTS mission_rewards(id TEXT PRIMARY KEY,enrollment_id TEXT NOT NULL UNIQUE REFERENCES enrollments(id),user_id TEXT NOT NULL REFERENCES users(id),customer TEXT,code TEXT NOT NULL UNIQUE,promotion_id TEXT UNIQUE,status TEXT NOT NULL DEFAULT 'pending',expires INTEGER NOT NULL,used_order TEXT,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS mission_gifts(order_id TEXT PRIMARY KEY REFERENCES mission_orders(id),code TEXT NOT NULL UNIQUE,redeemed_by TEXT REFERENCES users(id),redeemed_at INTEGER,waiver_at INTEGER,waiver_text TEXT);
 CREATE TABLE IF NOT EXISTS goal_profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),goal TEXT NOT NULL,locale TEXT NOT NULL,level TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS goal_progress(user_id TEXT NOT NULL REFERENCES users(id),mission TEXT NOT NULL,outcome TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,support INTEGER NOT NULL DEFAULT 0,completed INTEGER,PRIMARY KEY(user_id,mission));
 `);
    if (version.user_version < 3)
      instance.exec("ALTER TABLE outbox ADD COLUMN lease_token TEXT;");
    if (
      version.user_version < 6 &&
      !instance
        .prepare("PRAGMA table_info(credit_purchases)")
        .all()
        .some((c) => c.name === "pack")
    )
      instance.exec(
        "ALTER TABLE credit_purchases ADD COLUMN pack TEXT NOT NULL DEFAULT 'conversation-50';",
      );
    for (const [column, definition] of Object.entries({
      locale: "TEXT NOT NULL DEFAULT 'fr-FR'",
      tier: "TEXT NOT NULL DEFAULT 'sprint'",
    })) {
      if (
        !instance
          .prepare("PRAGMA table_info(mission_offers)")
          .all()
          .some((c) => c.name === column)
      )
        instance.exec(
          `ALTER TABLE mission_offers ADD COLUMN ${column} ${definition}`,
        );
    }
    for (const column of ["order_id", "session_id"]) {
      if (
        !instance
          .prepare("PRAGMA table_info(inbox_jobs)")
          .all()
          .some((c) => c.name === column)
      )
        instance.exec(`ALTER TABLE inbox_jobs ADD COLUMN ${column} TEXT`);
    }
    for (const [column, definition] of Object.entries({
      customer: "TEXT",
      kind: "TEXT NOT NULL DEFAULT 'self'",
      recipient_email: "TEXT",
      message: "TEXT",
      reference: "TEXT",
      receipt_json: "TEXT",
      promotion_id: "TEXT",
      refund_status: "TEXT",
      refund_id: "TEXT",
      pricing_version: "INTEGER NOT NULL DEFAULT 1",
    })) {
      if (
        !instance
          .prepare("PRAGMA table_info(mission_orders)")
          .all()
          .some((c) => c.name === column)
      )
        instance.exec(
          `ALTER TABLE mission_orders ADD COLUMN ${column} ${definition}`,
        );
    }
    instance.exec(`INSERT OR IGNORE INTO mission_access(user_id,order_id) SELECT user_id,order_id FROM enrollments;
    UPDATE mission_orders SET customer=(SELECT customer FROM users WHERE users.id=mission_orders.user_id) WHERE customer IS NULL;
    UPDATE mission_orders SET reference=substr(session_id,-8) WHERE reference IS NULL AND session_id IS NOT NULL;
    INSERT OR IGNORE INTO mission_customers(user_id,customer,email) SELECT user_id,customer,email FROM mission_orders WHERE customer IS NOT NULL;
    CREATE INDEX IF NOT EXISTS mission_reference ON mission_orders(reference);`);
    if (version.user_version < 8)
      instance.exec(
        "UPDATE enrollments SET status='active' WHERE status='expired' AND order_id IN (SELECT id FROM mission_orders WHERE status='paid')",
      );
    instance.exec("PRAGMA user_version=9; COMMIT;");
  } catch (error) {
    instance.exec("ROLLBACK;");
    instance.close();
    instance = undefined;
    throw error;
  }
  return instance;
}
export function get<T>(
  sql: string,
  ...args: (string | number | null)[]
): T | undefined {
  return db()
    .prepare(sql)
    .get(...args) as T | undefined;
}
export function all<T>(sql: string, ...args: (string | number | null)[]): T[] {
  return db()
    .prepare(sql)
    .all(...args) as T[];
}
export function run(sql: string, ...args: (string | number | null)[]) {
  return db()
    .prepare(sql)
    .run(...args);
}
export function tx<T>(fn: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try {
    const value = fn();
    db().exec("COMMIT");
    return value;
  } catch (e) {
    db().exec("ROLLBACK");
    throw e;
  }
}
export const now = () => Math.floor(Date.now() / 1000);
