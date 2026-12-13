# Run and publish PlayTalk

PlayTalk needs Node.js 24.7 or newer and persistent writable disk for SQLite. Its optional local speech and conversation models need native binaries and model files. A static export or a normal Vercel serverless deployment does not provide this runtime.

## Hackathon demo

The temporary HTTPS demo runs on this Mac behind ngrok, using its own empty database under `data/publish/`. It does not publish the owner's existing learner database. The Mac, app server, local AI process and tunnel must remain running. The public URL can change when the tunnel restarts. Free ngrok may show a visitor warning before the app.

Only Stripe sandbox keys are accepted by this build. Use Stripe test card `4242 4242 4242 4242`, a future expiry and any three-digit CVC; no real charge occurs. Checkout collects its own payer email without app signup. Guest learning progress belongs to the browser cookie. Paid Mission access can be restored on Rewards & receipts using the checkout email and order reference; keep that reference private. The demo recovery method needs proof of email control before production use.

The GitHub repository excludes `.env.local`, every local database, models, logs, recordings, payment evidence and build output. Generated narration is also excluded: package reviewed `public/audio/` assets separately or generate them as described in [local speech setup](LOCAL_SPEECH.md). A source-only clone uses available browser speech when the recordings are absent.

## Managed hosting on this Mac

The configured Mac uses a user LaunchAgent (`com.playtalk.hosting`) with automatic restart and start at login. Its private supervisor adopts the verified PlayTalk services, keeps the public app, billing workers, ngrok and local AI running, and preserves the separate local journey databases. It prevents idle system sleep only while hosting is active. Closing the laptop, logging out, losing connectivity or powering off can still interrupt availability.

Next.js releases are copied into separate immutable directories before activation. The public server serves its own release’s JavaScript and CSS, so rebuilding the working checkout cannot remove the active site’s assets. Local models, reviewed narration and databases are kept separately; the public database and browser cookies survive release changes.

On this configured Mac, inspect or explicitly stop/start hosting with:

```sh
node data/publish/host-control.mjs status
node data/publish/host-control.mjs stop
node data/publish/host-control.mjs start
```

The private supervisor scripts, release copies, service logs and LaunchAgent settings are not committed to GitHub. The stop command disables automatic restart until hosting is explicitly started again. It only stops verified PlayTalk processes.

## Run from GitHub

```sh
git clone https://github.com/lokendra005/PlayTalk.git
cd PlayTalk
npm ci
cp .env.example .env.local
chmod 600 .env.local
```

Edit `.env.local` with the server URL, database path and sandbox Stripe configuration. Never commit that file. Then:

```sh
npm run db:migrate
npm run build
node --env-file=.env.local node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3001
```

Run the billing worker in a separate process with the same environment and database:

```sh
node --env-file=.env.local --import tsx scripts/worker.ts
```

For local webhook tests, forward Stripe sandbox events to the same app instance:

```sh
stripe listen --forward-to http://127.0.0.1:3001/api/stripe/webhook
```

Set `STRIPE_WEBHOOK_SECRET` to that listener's secret and restart the app and worker. Configure a deployed Stripe endpoint separately; listener secrets and Dashboard endpoint secrets differ.

## Persistent deployment

Use a Linux VM or a persistent Node container with an attached disk, rather than an ephemeral serverless filesystem. Install Node 24.7+, HTTPS reverse proxy and the OS-specific speech binaries. Clone the repo, run `npm ci` and `npm run build`, set `DATABASE_PATH` to an absolute path on the persistent disk, and set `APP_URL` to the exact public HTTPS origin. Start the web process and worker above under a process supervisor. Back up SQLite with its online backup API; do not copy only a live `.sqlite` file while WAL writes are active.

Install the configured local model services on the same host using [local speech setup](LOCAL_SPEECH.md), or disable them explicitly. Mac binaries under `data/` cannot run on Linux. Keep the model service on loopback; expose only the app through HTTPS. Run a fresh browser/voice/checkout test after deploying, as microphone permissions and model availability differ from this Mac.

Public sale remains disabled until Stripe Tax business details, reviewed consumer terms and actual transactional email delivery are configured. `MISSION_DEMO_MODE` is only for the explicitly labelled sandbox demonstration.
