# Revibe

Iris is the default interface. Today supports direct mood selection, optional private notes and detailed check-ins. Weekly insights expands the rolling chart. Trends opens 30 days of history. On mobile, More opens Pause, Community, Resources, Profile and sign-out. The one-minute pause runs locally and stores no activity.

Revibe runs on Next.js App Router, TypeScript, Mongoose and MongoDB. The server uses the ReVibe database. Use a separate MongoDB deployment for development. No migration is needed for this release.

## Run locally

Use Node 24 and npm. Run `npm ci`. For a self-contained development setup, start `npm run db:dev` in a separate terminal before `npm run dev`. Keep it running. The first run downloads MongoDB if needed, generates local credentials in `.env.development.local` and starts authenticated MongoDB on 127.0.0.1 port 27187. Data persists in `.revibe-dev/`. Both paths are git-ignored. Keep them together and private. Restart with the same command after a reboot. Use synthetic data for development.

For an existing MongoDB deployment, skip the helper and configure the environment manually. Create an untracked `.env.local` with a local connection and a private signing secret of at least 32 characters. Generate a fresh secret with `openssl rand -hex 32`.

```dotenv
DATABASE_URL=mongodb://127.0.0.1:27017
JWT_SECRET=
```

Run `npm run dev` and open http://localhost:3000. Production uses `npm run build`, then `npm start` behind HTTPS. Forward the original Host and allow unbuffered event streams. Disable public caching of private routes, request body logging and session replay. Limit upload size and request volume at the edge. Keep production credentials in the deployment secret store.

## Configuration

| Setting | Purpose |
| --- | --- |
| EMAIL and PASS | Gmail sender and app password for recovery codes and opted-in check-in confirmations |
| NVIDIA_API_KEY | Server-only NVIDIA key for Nemotron 3.5 Decision 8B and Lightning 30B A3B. Decision requires preview access. |
| REDIS_URL and REDIS_PASSWORD | Optional Redis pub/sub for cross-worker Community refreshes. Streams also refresh periodically |
| REVIEWER_IDS | Comma-separated MongoDB user IDs of trained reviewers, without spaces. Leave empty to disable reports. Verify assignments and resolve open tickets before removing a reviewer |
| NEXT_PUBLIC_QUICK | Set to off to require details on new writes. The reader remains compatible with quick and legacy entries |
| NEXT_PUBLIC_STILLWATER | Legacy flag name retained for existing deployments. Set to off to restore the classic palette, typography and simpler corners while retaining updated screens and data handling |
| REVIBE_METRICS and NEXT_PUBLIC_CHECKIN_COUNTS | Both default off. Set both to on for daily aggregate save counters and form opens after privacy review |

Rebuild for public flag changes. The new session format requires signing in again. Previous light, dark and system choices still use next-themes. API payloads have changed with their callers. Deploy UI and routes together. Older clients must refresh. The former public notification endpoint was removed. Avoid rolling back to the insecure session implementation.

## Data and delivery

- New check-ins use a submission ID scoped to the user's existing mood container. The first insert can send one generic confirmation. Automatic retries return the original ID without resending. Email is best effort and can be missed if the server stops after saving. Edits update the selected entry and invalidate its analysis.
- A rolling local week ends today. The latest entry per day supplies summary values, and missing values are excluded individually. Legacy scores remain separate. History preserves all entries and their original field spelling.
- Optional analysis sends the nine detailed inputs, including free text, to the existing Render predictor. Automated chat sends the newest message to NVIDIA Decision 8B to estimate whether the person wants suggestions. NVIDIA Lightning generates replies from the current message and up to ten preceding exchanges. If the decision service fails, Lightning continues without style guidance. Weekly sharing adds only dates and numeric summaries. Private notes are part of check-in history and exports. They are excluded from prediction and chat requests. Saving new conversation exchanges is a separate opt-in.
- Profile supports category export and confirmed deletion from the active database. Data persists until deleted. Check-in deletion covers the legacy score array and dismissed suggestions. Deleting bookmarks leaves shared articles intact. Deleting check-ins cannot remove derived goals, posts, saved chat content, delivered emails, exports, provider copies or backups. Establish backup expiry and provider retention agreements before rollout. Review tickets and community posts have separate lifecycles.
- Daily goals reset by local date without penalties. In-app reminders appear on Home while open, respect quiet hours, and stop when paused. No background scheduler is required.
- With metrics enabled the CheckInCounts collection stores daily totals keyed by UTC day, flow, event and optional 100 ms duration bucket capped at 60 seconds. Compare saves to opens by flow, failures, retries and median backend persistence latency from cumulative buckets. Opening details also counts the initial quick prompt. Email totals measure successful send calls. Use synthetic retry tests to check duplicates. No per-person funnel or delivery tracking is collected.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run test:services
npm run build
npm run test:browser
```

Service and browser suites launch disposable MongoDB on loopback. First use downloads a platform binary. The browser suite uses installed Google Chrome and port 3498. Run with default feature flags and a fresh build. Screenshots go to ignored test-results. Tests use synthetic accounts, mocked service calls or offline integrations. Do not supply production credentials. The optional Redis test writes transient test data and requires a dedicated test Redis.

See [implementation progress](IMPLEMENTATION_PROGRESS.md) for release checks and remaining operational work.

### Database troubleshooting

Run `npm run db:check` from the project directory to load the Next.js development environment, check DNS for Atlas SRV connections and verify read access to ReVibe. It does not print connection strings or records.

Encode reserved characters in the username and password individually. For example, use `%40` for a literal `@` in a password and leave the separator before the hostname unchanged.

If hostname lookup fails, confirm the Atlas cluster is running and compare the hostname in the current Drivers connection string with DATABASE_URL. Check the configured DNS resolver if the hostname matches. Restart the dev server after changing local environment settings. Keep credentials out of messages and version control. Local MongoDB and Atlas are separate databases. Running the local helper will not restore an Atlas connection.


### Support chat

Configure NVIDIA_API_KEY in the server environment and restart Next.js. The UI is at /support. Use the sliders next to the composer for history and weekly context, and the clock to read saved conversations. Both switches start off for each new conversation. On desktop, Enter sends and Shift+Enter inserts a line break. On touch devices the send button submits. A failed request leaves the draft available.

The server uses [NVIDIA System One](https://build.nvidia.com/nvidia/nemotron-3.5-decision-8b/apireference) for style guidance only. This endpoint returns a structured probability. It never generates chat text or controls access to contacts. The second request uses NVIDIA chat completions. Only final message content is returned. Node 24 uses the platform trust store alongside its bundled authorities for these requests. Never disable certificate checks.
