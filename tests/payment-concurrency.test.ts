import { expect, it } from "vitest";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const imports = `
const {randomUUID}=await import('node:crypto');
const {db,run,get,now}=await import('./lib/server/db.ts');
const {createSession}=await import('./lib/server/security.ts');
const {start,action,chapter}=await import('./lib/server/game.ts');
const {tasksFor}=await import('./content/catalog.ts');
function advance(u,p){return action(u,p.id,{requestId:randomUUID(),expectedVersion:p.version,...(p.node===-1?{kind:'continue'}:p.node===3?{kind:'choice',choiceId:'0'}:{kind:'text',text:tasksFor(chapter(p.edition),p.state.route||0)[p.node>3?p.node-1:p.node].model})});}
`;
function seed(path: string, code: string) {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "-e", imports + code],
    {
      env: { ...process.env, DATABASE_PATH: path, DEMO_CONTENT: "true" },
      encoding: "utf8",
    },
  );
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(result.stdout);
}
async function race(path: string, codes: string[]) {
  const jobs = codes.map((code) => {
    const child = spawn(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        imports +
          `
process.send('ready');
process.once('message',()=>{try{const result=(()=>{${code}})();process.send({ok:true,result});}catch(e){process.send({ok:false,code:e.code,message:e.message});}finally{db().close();process.disconnect();}});
`,
      ],
      {
        env: { ...process.env, DATABASE_PATH: path, DEMO_CONTENT: "true" },
        stdio: ["ignore", "ignore", "pipe", "ipc"],
      },
    );
    let error = "";
    child.stderr?.on("data", (chunk) => {
      error += chunk;
    });
    let ready!: () => void;
    const waiting = new Promise<void>((resolve) => {
      ready = resolve;
    });
    let result:
      { ok: boolean; code?: string; result?: { status?: string } } | undefined;
    const finished = new Promise<typeof result>((resolve, reject) => {
      child.on("error", reject);
      child.on("message", (message) => {
        if (message === "ready") ready();
        else result = message as typeof result;
      });
      child.on("exit", (code) => {
        ready();
        if (code === 0 && result) resolve(result);
        else reject(new Error(error || `Child exited ${code}`));
      });
    });
    return { child, waiting, finished };
  });
  try {
    await Promise.all(
      jobs.map((job) => Promise.race([job.waiting, job.finished])),
    );
    for (const job of jobs) if (job.child.connected) job.child.send("go");
    return await Promise.all(jobs.map((job) => job.finished));
  } finally {
    for (const job of jobs) if (job.child.exitCode === null) job.child.kill();
  }
}
const setupTerminal = `
const u=createSession().user;
run('INSERT INTO subscriptions VALUES(?,?,?,?,?,?,?)',u,'sub_'+u,'cus_'+u,'active',now()-100,now()+10000,now());
let first=start(u,{edition:'coast:c1:fr-FR',requestId:randomUUID()});
while(first.status!=='completed')first=advance(u,first);
let p=start(u,{edition:'coast:c2:fr-FR',storyRun:first.storyRun,requestId:randomUUID(),confirm:true});
while(p.node<6)p=advance(u,p);
console.log(JSON.stringify({u,p,input:{requestId:randomUUID(),expectedVersion:p.version,kind:'text',text:tasksFor(chapter(p.edition),p.state.route||0)[5].model}}));
db().close();
`;
it.each([true, false])(
  "eight processes completing a paid chapter with shared request ID=%s create exactly one billable completion",
  async (sameId) => {
    const directory = mkdtempSync(join(tmpdir(), "playtalk-payment-race-")),
      path = join(directory, "billing.sqlite");
    try {
      const fixture = seed(path, setupTerminal);
      const results = await race(
        path,
        Array.from(
          { length: 8 },
          () =>
            `return action(${JSON.stringify(fixture.u)},${JSON.stringify(fixture.p.id)},${JSON.stringify({ ...fixture.input, requestId: sameId ? fixture.input.requestId : randomUUID() })});`,
        ),
      );
      expect(results.filter((result) => result?.ok)).toHaveLength(
        sameId ? 8 : 1,
      );
      if (!sameId)
        expect(
          results
            .filter((result) => !result?.ok)
            .every((result) => result?.code === "STALE_VERSION"),
        ).toBe(true);
      const db = new DatabaseSync(path);
      expect(db.prepare("SELECT count(*) n FROM ledger").get()?.n).toBe(1);
      expect(db.prepare("SELECT count(*) n FROM outbox").get()?.n).toBe(1);
      expect(
        db
          .prepare(
            "SELECT count(*) n FROM completions WHERE edition='coast:c2:fr-FR'",
          )
          .get()?.n,
      ).toBe(1);
      expect(
        db.prepare("SELECT sum(price) total FROM ledger").get()?.total,
      ).toBe(0);
      db.close();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  },
  20000,
);

it("simultaneous French and German starts reserve only one included chapter across processes", async () => {
  const directory = mkdtempSync(join(tmpdir(), "playtalk-reservation-race-")),
    path = join(directory, "billing.sqlite");
  try {
    const fixture = seed(
      path,
      `
const u=createSession().user;run('INSERT INTO subscriptions VALUES(?,?,?,?,?,?,?)',u,'sub_'+u,'cus_'+u,'active',now()-100,now()+10000,now());
const openings=[];for(const locale of ['fr-FR','de-DE']){let p=start(u,{edition:'coast:c1:'+locale,requestId:randomUUID()});while(p.status!=='completed')p=advance(u,p);openings.push({edition:'coast:c2:'+locale,storyRun:p.storyRun});}
console.log(JSON.stringify({u,openings}));db().close();`,
    );
    const results = await race(
      path,
      fixture.openings.map(
        (opening: object) =>
          `return start(${JSON.stringify(fixture.u)},${JSON.stringify({ ...opening, requestId: randomUUID(), confirm: true })});`,
      ),
    );
    expect(results.filter((result) => result?.ok)).toHaveLength(1);
    expect(results.find((result) => !result?.ok)?.code).toBe("ACTIVE_PREMIUM");
    const db = new DatabaseSync(path);
    expect(
      db
        .prepare("SELECT count(*) n FROM reservations WHERE status='reserved'")
        .get()?.n,
    ).toBe(1);
    expect(db.prepare("SELECT count(*) n FROM ledger").get()?.n).toBe(0);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 20000);

it("failed outbox persistence rolls back the entire paid completion and its idempotency receipt", () => {
  const directory = mkdtempSync(join(tmpdir(), "playtalk-money-rollback-")),
    path = join(directory, "billing.sqlite");
  try {
    const fixture = seed(path, setupTerminal);
    const snapshot = seed(
      path,
      `console.log(JSON.stringify(db().prepare('SELECT node,version,status FROM plays WHERE id=?').get(${JSON.stringify(fixture.p.id)})));db().close();`,
    );
    const result = seed(
      path,
      `
db().exec("CREATE TRIGGER fail_usage BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT,'simulated storage failure'); END;");
let failed=false;try{action(${JSON.stringify(fixture.u)},${JSON.stringify(fixture.p.id)},${JSON.stringify(fixture.input)});}catch(e){failed=e.message.includes('simulated storage failure');}
const beforeRetry={failed,play:db().prepare('SELECT node,version,status FROM plays WHERE id=?').get(${JSON.stringify(fixture.p.id)}),ledger:db().prepare('SELECT count(*) n FROM ledger').get().n,receipts:db().prepare('SELECT count(*) n FROM requests WHERE request_id=?').get(${JSON.stringify(fixture.input.requestId)}).n,completions:db().prepare("SELECT count(*) n FROM completions WHERE edition='coast:c2:fr-FR'").get().n};
db().exec('DROP TRIGGER fail_usage;');
const retry=action(${JSON.stringify(fixture.u)},${JSON.stringify(fixture.p.id)},${JSON.stringify(fixture.input)});
console.log(JSON.stringify({beforeRetry,retry:retry.status,ledger:db().prepare('SELECT count(*) n FROM ledger').get().n,outbox:db().prepare('SELECT count(*) n FROM outbox').get().n}));db().close();`,
    );
    expect(result.beforeRetry).toEqual({
      failed: true,
      play: snapshot,
      ledger: 0,
      receipts: 0,
      completions: 0,
    });
    expect(result).toMatchObject({ retry: "completed", ledger: 1, outbox: 1 });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it("eight processes migrate the same v2 database atomically and preserve pending usage", async () => {
  const directory = mkdtempSync(join(tmpdir(), "playtalk-migration-race-")),
    path = join(directory, "billing.sqlite");
  try {
    seed(
      path,
      `const u=createSession().user;run('INSERT INTO ledger VALUES(?,?,?,?,?,?,?)','event',u,'chapter','period','cus_fixture',99,now());run('INSERT INTO outbox(id) VALUES(?)','event');db().exec('ALTER TABLE outbox DROP COLUMN lease_token; PRAGMA user_version=2;');console.log('{}');db().close();`,
    );
    const results = await race(
      path,
      Array.from(
        { length: 8 },
        () => `return db().prepare('PRAGMA user_version').get();`,
      ),
    );
    expect(results.every((result) => result?.ok)).toBe(true);
    const db = new DatabaseSync(path);
    expect(db.prepare("PRAGMA user_version").get()?.user_version).toBe(8);
    expect(
      db.prepare("SELECT id,status,attempts,lease_token FROM outbox").get(),
    ).toEqual({
      id: "event",
      status: "pending",
      attempts: 0,
      lease_token: null,
    });
    expect(db.prepare("SELECT price FROM ledger").get()?.price).toBe(99);
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 20000);
