# AutomationHub: project handover

_Updated 3 December 2026. Everything below was checked against the code and the live site on that date._

| | |
|---|---|
| Live site | https://www.industrialautomation.website (status: `/api/health` reports `ok`, database `up`) |
| Repository | https://github.com/Aureum21/industrial_automation, branch `main` (every push deploys to production on Vercel) |
| Public author name | `alex_eng_aut` (owner account) |
| Hosting | Vercel (Next.js) + Neon Postgres |
| Tests | 458 automated tests, all passing |

## 1. What the site is

A free, browser-based place to learn industrial control logic (PLC programming) by building and running it. Nothing to install.

| Section | URL | What it offers |
|---|---|---|
| How-to guides | `/how-to` | **160** classic PLC programs (traffic light, star-delta, PID, CIP, vending machine, level crossing, injection moulding…), each with a live circuit, ladder view, steps, mistakes, FAQ and generated Arduino code. The main search-traffic entry point. |
| Challenges | `/challenges` | 14 auto-graded exercises. Progress syncs to the account when signed in. |
| Logic Lab | `/lab` | Function-block editor and simulator: ladder view, HMI builder, logic analyzer, share links, embed code, Arduino export, publish to gallery. |
| Block library | `/library`, `/library/<block>` | A page for each of the 74 blocks, with a live demo. |
| Gallery | `/gallery` | Community circuits: publish, run, open a copy (fork), delete (author or owner). |
| Masterclasses | `/blogs`, `/post/<slug>` | 11 long articles with embedded labs, plus community articles written in the Studio (`/write`). |
| Embed widget | `/embed#c=…` | Read-only, runnable circuit for other websites (iframe). |

## 2. Accounts and access

- **Owner account** `alex_eng_aut`. It can edit or delete every article and gallery circuit. Others edit only their own.
- **Google Search Console**: property `https://www.industrialautomation.website/`, owned by the Google account used on 21 Nov 2026. Verified with `public/google61c0b33a2443c7b1.html`; **do not delete that file**. The sitemap is submitted.
- **Vercel** and **Neon**: in the owner's accounts. Production secrets are in Vercel environment variables, never in the repository.

Environment variables (see `.env.example`):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon connection string. Without it the site runs read-only (simulator, guides, built-in articles, challenges). |
| `OWNER_INITIAL_PASSWORD` | Fresh databases only: creates the owner account on first start. Remove it after the first sign-in. |
| `NEON_FETCH_ENDPOINT` | Local development only: points the Neon driver at `scripts/local-db-proxy.mjs`. |

## 3. Technology and architecture

Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, React Flow (`@xyflow/react`), Neon serverless Postgres, zod. Read `node_modules/next/dist/docs` before relying on Next.js behaviour (see `AGENTS.md`).

| Layer | Where | Rules |
|---|---|---|
| Simulator | `src/lib/LogicEngine.ts`, `src/lib/automation/` | Pure TypeScript, deterministic, 100 ms scan in the UI. Feedback must go through a scan-delay block (or a transfer function). Editing previews outputs but never changes block memory. |
| Arduino export | `src/lib/codegen/arduinoGenerator.ts` | Must match the simulator scan for scan; `tests/arduino_parity.test.ts` compiles sketches with g++ and compares every signal. |
| Ladder view | `src/lib/automation/ladder.ts`, `src/components/lab/LadderView.tsx` | Generated from the function blocks; contacts of inputs are clickable. |
| Challenges | `src/lib/challenges/` | Content in `catalog.ts`, grader in `grader.ts`; reference solutions only in `tests/challenges.test.ts`. |
| How-to guides | `src/lib/howto/` | See section 5. |
| Server | `src/server/` (server-only) | Database, migrations, sessions, rate limits, business rules. API routes in `src/app/api/` stay thin. |
| Shared | `src/shared/` | Types, permissions, zod validation, URL safety; the server always re-checks. |
| Browser API client | `src/lib/api/client.ts` | The only place the browser calls the API. Responses are `{ data }` or `{ error: { message } }`. |

**Database.** Migrations in `src/server/db/migrations.ts` run once on the first request and are recorded in `schema_migrations`; they are append-only. Applied so far: `001_initial_schema`, `002_owner_flag`, `003_hashed_sessions`, `004_strip_author_email_from_articles`, `005_rate_limits`, `006_challenge_progress`, `007_gallery_circuits`.

**Security.** Sessions use the HttpOnly cookie `ah_session`; only the SHA-256 of the token is stored, and sessions last 30 days. Passwords are hashed with scrypt. Rate limits (`src/server/rateLimit.ts`) cover sign-in, sign-up, password change, publishing, gallery and progress. Every page except `/embed` refuses to be framed, and pages send nosniff and a referrer policy.

## 4. Working on it

```sh
npm install
npm run dev               # http://localhost:3000
npm test                  # all tests (parity tests need g++)
npm run typecheck
npm run lint              # must report 0 errors (32 known warnings)
npm run build
npm run smoke:api         # 71 end-to-end API checks against a local Postgres
```

Local database for the smoke test: Postgres on port 5433, then `PSQL="psql -h /tmp -p 5433 -U app" bash scripts/smoke-fixtures.sh`, `npm run db:proxy`, and start the app with `DATABASE_URL=postgres://app@localhost:5433/automationhub NEON_FETCH_ENDPOINT=http://localhost:4444/sql`.

**Before every push:** tests, typecheck, lint, build. A push to `main` goes live within about two minutes. Commit as `alex_eng_aut`.

## 5. How-to guides (the SEO content system)

- Data: `src/lib/howto/catalog.ts` plus `batch2.ts` … `batch17.ts` (10 guides per batch file). Categories: `categories.ts`. Type: `types.ts`.
- Page: `src/app/how-to/[slug]/page.tsx`. It renders the answer, a live circuit (ladder view first unless there are analog inputs), I/O table, explanation, steps, mistakes, generated Arduino code, FAQ (with FAQPage JSON-LD) and related links. The page also has an Open Graph image.
- **Verification** (`tests/howto.test.ts`) runs for every guide:
  1. the circuit passes its scenarios (checks at time points, `during` on-share checks, `never` rules checked on every scan);
  2. it exports to an Arduino Uno with no issues;
  3. **wire coverage**: deleting any single wire must make a scenario fail. Intentional backup wiring is listed in `REDUNDANT_BY_DESIGN` with a reason, and wires into display-only outputs are skipped;
  4. every guide is in exactly one category.
- **Adding a guide:** write it in a batch file, add the slug to a category, then run `node --experimental-strip-types --test tests/howto.test.ts`. If coverage fails, add a scenario step or simplify the circuit. This check has caught real bugs.
- Gotchas: AND/OR blocks have only two inputs (chain them); a latch reset by a timer fed by that latch is a feedback loop and needs a `SCAN_DELAY`; an unwired analog input reads 0, so a wire from a 0 constant must go in `REDUNDANT_BY_DESIGN`; challenge links must be existing challenge slugs. Batches 15–17 have a `pulses()` helper for counter scenarios.
- Guides with a closed control loop contain a simulated process (math + transfer function); their `arduinoNote` tells readers to replace it with a sensor.

## 6. History (main milestones)

| Date | Milestone |
|---|---|
| Oct 2026 | Original site: lab, masterclasses, Studio. |
| 20–21 Nov | Personal branding removed (author `alex_eng_aut`). Proper backend: server layer, hashed sessions, owner permissions, migrations, rate limits. Challenges, share links, Arduino exporter rewrite with parity tests. |
| 21 Nov (overnight) | Block guide pages, sitemap/robots, embed widget, ladder view, progress sync, community gallery. |
| 21 Nov | Search Console set up, sitemap submitted, homepage and first pages sent for indexing. How-to system built, grown to 100 guides with wire-coverage testing. Fixed: P-only controller kept a hidden integral (simulator and Arduino code). |
| 3 Dec | Handover file written. 60 more guides (batches 12–17, 160 total): motor protection, process calculations (ratio, split range, dew point, kWh, PT100), everyday machines (vending, coffee, level crossing, alarm system), industrial machines (palletizer, cut to length, injection moulding, leak test, defrost) and home projects (aquarium, chicken coop door). All verified, pushed and in the sitemap. |

## 7. Known gaps

- **Phone layout of the guides is not yet checked.** Google ranks the mobile version; this is the top technical task.
- **No visitor analytics.** Enable Vercel Analytics (Vercel dashboard → Project → Analytics), then add `@vercel/analytics` to the root layout.
- No links from other websites yet, so Google rankings will build slowly.
- Not exportable to Arduino: random, stairway/multifunction switches, calendar timers, frequency trigger, message/softkey blocks, and the simulation-only plant models (DC motor, servo, kinematics).
- Several masterclasses tell incident stories without sources; verify them or label them as illustrative.
- `/journal` pages still use the old dark theme and are not linked from navigation.
- Web Serial "hardware in the loop" for the Arduino export is not started.

## 8. What to do next (in order)

1. **Mobile check and speed** of the how-to pages; fix layout and Core Web Vitals.
2. **Analytics**: switch it on (see above) to learn which guides people read and whether they press Run.
3. **Links and visitors**: helpful answers on r/PLC and PLCtalk that link the matching guide; short LinkedIn posts as `alex_eng_aut`; offer the free embed widget to technical-college instructors.
4. **Request indexing** for a few of the new guides in Search Console (the sitemap covers them, but requesting speeds up discovery).
5. **Read Search Console** from about two weeks after 21 Nov: improve pages ranking in positions 8–20 and write new guides for searches the site nearly ranks for.
6. **Monetisation**, once traffic is steady (needs a Stripe account): a Pro tier at about $5–8 per month or $49 per year (private saved circuits, completion certificate, advanced challenges, more Arduino export). Keep the lab, guides, basic challenges and gallery free. Later, classroom licences for schools and training centres.

## 9. Keeping this file current

Update this file (and the project copy `claude/HANDOVER.md`) at the end of every working session: guide count, history row, gaps and next steps.
