# Flöda

Flöda is a multi-tenant campaign tool. A user writes one brief, and the app uses AI to write copy and create images for Instagram, Facebook, Threads, LinkedIn, TikTok, YouTube, Google Ads, Meta Ads, email and SMS. Posts can be edited and exported. Instagram, Facebook, Threads and Meta Ads can also be published directly, and their results are shown in the app. Everything that has been published appears in a calendar that can be subscribed to.

The UI is in Swedish.

**Stack:** Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript, Prisma 6 on PostgreSQL, NextAuth 4 (credentials and JWT), Google Gemini, Tailwind CSS 4, and optionally S3, Resend and the Meta Graph API.

## Contents

- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Development and production modes](#development-and-production-modes)
- [Functionality](#functionality)
- [Code structure](#code-structure)
- [Conventions](#conventions)
- [Database](#database)
- [Deploying and going live](#deploying-and-going-live)
- [Known limitations](#known-limitations)

## Getting started

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill it in. See [Environment variables](#environment-variables).
3. Create the database tables: `npx prisma db push`
4. Start the app: `npm run dev`, then open <http://lvh.me:3000>.
5. Create the super admin: go to <http://lvh.me:3000/auth/admin-setup> and enter the address in `ADMIN_EMAIL`. Without Resend configured, the verification link appears on screen. Open it and choose a password.
6. To try it as a customer, sign up at `/auth/signup`. This creates a workspace with you as its owner.

Use `lvh.me` rather than `localhost`. The session cookie needs a domain with a dot, and `lvh.me` resolves to your own machine. In development, requests to `localhost` are redirected to the root domain.

| Command | Does |
|---|---|
| `npm run dev` | Starts the dev server |
| `npm run build` / `npm start` | Builds and runs the production version |
| `npx tsc --noEmit` | Type check |
| `npx eslint src` | Lint |
| `npm run db:reset` | Recreates the database from the schema. **Wipes all data.** |

## Environment variables

See `.env.example` for an example of each.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `NEXTAUTH_SECRET` | Yes | Signs session tokens and calendar feed links. If it changes, everyone is logged out and existing calendar subscriptions stop working. |
| `NEXTAUTH_URL` | Yes | Full URL of the app, e.g. `https://example.com`. With `https`, the session cookie is marked secure. |
| `NEXT_PUBLIC_ROOT_DOMAIN` | Yes | The root domain, e.g. `example.com` or `lvh.me:3000`. Must contain a dot, or login won't work. |
| `NEXT_PUBLIC_TENANT_ROUTING` | No | `path` (default) or `subdomain`. See [Workspaces and addresses](#workspaces-and-addresses). Read at build time. |
| `AI_KEY_ENCRYPTION_SECRET` | Yes | Encrypts saved secrets: AI keys, the S3 secret, and the Meta and Threads app secrets. If it changes, saved secrets can no longer be read and must be entered again. |
| `ADMIN_EMAIL` | Yes | The only address that can become super admin |
| `RESEND_API_KEY`, `EMAIL_FROM` | In production | Send the admin verification email |
| `GEMINI_TEXT_API_KEY` | Unless set in admin | Gemini key for text, and for images if there is no image key |
| `GEMINI_IMAGE_API_KEY` | No | Separate Gemini key for images |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_PUBLIC_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | In production | Image storage. Can also be set in admin settings. |
| `UPLOAD_DIR` | No | Local upload folder when S3 isn't used. Default `storage/uploads`. |
| `META_APP_ID`, `META_APP_SECRET` | For publishing | Meta app for Instagram, Facebook and Meta Ads. Can also be set in admin settings. |
| `THREADS_APP_ID`, `THREADS_APP_SECRET` | For publishing | Threads app. Can also be set in admin settings. |
| `META_GRAPH_VERSION` | No | Graph API version. Default `v23.0`. |

Settings saved in admin settings take priority over the same settings in `.env`.

## Development and production modes

Everything that differs between testing and live is controlled by configuration, not by code changes. The parts below fall back to a simpler mode when they aren't configured.

| Area | Without configuration (dev/test) | Configured (live) |
|---|---|---|
| Workspace addresses | `example.com/w/<slug>` (`NEXT_PUBLIC_TENANT_ROUTING=path`) | `<slug>.example.com` (`subdomain`) |
| Image storage | Local disk in `storage/uploads/`, served at `/uploads/...` | S3 |
| Admin verification email | In `npm run dev`, the link is shown on screen. In production, setup fails with an error. | Sent with Resend |
| Meta and Threads | **Demo mode:** see below | Real sign-in through Meta and real publishing |
| AI | Requires a Gemini key in `.env`, in admin settings, or in the workspace's AI settings | Same |

### Demo mode

When no Meta or Threads app is configured, the publishing features still work, but nothing is sent to Meta:

- "Anslut" creates placeholder pages, an Instagram account, a Threads account and an ad account (`demo: true` in the database) instead of signing in through Meta.
- Publishing waits about a second and saves a publication without calling Meta.
- Stats are made up. They grow over time and stay the same between syncs.
- Demo accounts and publications are labelled "Demo" or "· demo" in the UI.

All demo code is marked with a `DEMO:` comment. List it with `grep -rn "DEMO:" src prisma`.

Note that a real publication requires S3, because Meta downloads the image from a public URL.

## Functionality

### Users, roles and sign-in

- **Sign-in** uses email and password (NextAuth credentials, JWT sessions, 30 days). The session cookie is set on `.<root domain>` so it works on every workspace subdomain.
- **Revoking sessions:** every request reloads the user from the database (`getCurrentUser` in `src/middleware/auth.ts`). A session stops working if the user isn't active or if `User.sessionVersion` has changed. It is increased when a user is deleted or when admin verification completes.
- **Roles:**
  - **Super admin** (`Role.SUPER_ADMIN`): the `/admin` area, and access to every workspace as if they were its owner. There can only be one address: `ADMIN_EMAIL`.
  - **Owner** (`MemberRole.OWNER`): everything a member can do, plus team management, transferring ownership, requesting a new address, and changing the workspace's AI and publishing settings.
  - **Member** (`MemberRole.MEMBER`): create, edit, export and publish campaigns, and edit the brand profile.
- **Signup** (`/auth/signup`, `POST /api/register`) creates a user, a workspace and an owner membership. It then reads the company's website and uses AI to fill in the brand profile before responding, which can take up to about 15 seconds. If that step fails, signup still succeeds.
- **Super admin setup** (`/auth/admin-setup`): sends a link valid for 30 minutes to `ADMIN_EMAIL`. The link lets the admin choose a password. The page isn't linked from anywhere, and it also works as the admin's password reset.
- **Account deletion** (`DELETE /api/account`) needs the password. Workspaces where the user is the only member are deleted with their files. The user is soft-deleted (status `DELETED`).
- There is no password reset for ordinary users.

### Workspaces and addresses

A workspace (`Tenant`) is one company or brand. All campaigns, connections and settings belong to a workspace.

- `src/proxy.ts` maps the address to the internal route `/tenant/[slug]/...`:
  - **Path mode:** `/w/<slug>/...` is rewritten, and the slug is saved in the `floda-workspace` cookie.
  - **Subdomain mode:** `<slug>.example.com/...` is rewritten.
- API routes live at `/api/...` without a slug. `requireTenantUser()` finds the workspace from the subdomain or from the `floda-workspace` cookie.
- **Addresses (slugs):** every new workspace gets a random readable slug, e.g. `happy-otter`. The address the user asked for at signup is saved as a request. The owner can request another under Inställningar → Subdomän. A super admin approves, declines or assigns it under `/admin/subdomains`. Once approved, the old address stops working.
- All routing logic is in `src/lib/domain.ts` and `src/proxy.ts`.

### Brand profile and onboarding

- The first time the owner logs in, they go through onboarding (`/onboarding`) in three steps: logo and colours, brand/audience/tone, and channels and social handles. It is completed once `Tenant.onboardedAt` is set.
- **Reading the website** (`src/lib/graphicalProfile/website/`): HTML and CSS are fetched and parsed to find brand colours, logos and text. The AI (`src/lib/ai/brandAi.ts`) turns the text into a description, target audience, tone of voice, forbidden words, CTA style, sender address and social handles.
- All outgoing requests to user-supplied URLs go through `src/lib/safeFetch.ts`. It blocks private and internal addresses (SSRF protection), including on redirects.
- The profile is edited later on the Varumärkesprofil page. The channels selected in the profile (`Tenant.platforms`) decide which channels new campaigns are created for.

### Campaigns

- **Create** (`/campaigns/new`, `POST /api/campaigns`):
  - The user enters a brief, warm or cold audience, an optional image style and an optional link.
  - One AI call writes a title and **two versions (A and B)** for each channel in the profile, following each channel's rules and character limits (`src/lib/campaignOptions.ts`).
  - Two images (A and B) are created in parallel. Images are shared by all channels in a campaign.
- **Edit** (`/editor/[id]`):
  - Each channel has a realistic preview (`PostPreview`).
  - The user chooses text A or B and image A or B for each channel, edits the text, and saves with the Save button or Ctrl+S. The editor warns about unsaved changes.
  - "Gör kortare", "Mer säljande" and similar buttons rewrite the text with AI. The result isn't saved until the user saves.
  - A new image, AI-generated or uploaded, replaces the old one immediately.
- **Email:** the email channel can be copied as ready HTML in the brand colours (`src/lib/emailHtml.ts`).
- **Export** (`GET /api/campaigns/[id]/export`): a ZIP with CSV, TXT, email HTML and the images in use. It contains only the chosen version for each channel.
- **Only Instagram, Facebook, Threads and Meta Ads can be published.** The other channels can be created, edited and exported.

### Publishing

Code: `src/lib/publishing/`. The owner connects accounts per workspace under Inställningar → Publicering och annonser. Any member can publish.

- **Connecting:**
  - Meta is used for Facebook, Instagram and Meta Ads; Threads has its own connection. Both use OAuth (`connect.ts`, `/api/connections/[provider]/callback`).
  - With several Facebook pages or ad accounts, the owner chooses which one to use.
  - Tokens are stored encrypted. Threads tokens are refreshed automatically.
- **Instagram, Facebook and Threads** (`publish.ts`): publishes the chosen text and image as a post.
- **Meta Ads** (`metaAds.ts`):
  - Publishing creates a campaign at Meta with one ad per text/image combination, so up to four ads for an A/B test.
  - The user chooses the variants, the delivery mode, the daily budget, the start and end, and the status:
    - **Delivery mode:** *Samtidigt* puts all ads in one ad set with a shared budget. *Varannan gång* gives each ad its own ad set, and they take turns during the day. That mode requires an end date.
    - **Status:** *Pausad* or *Aktiv*. Pausad is the default, so nothing costs money by mistake.
  - Audience, budget defaults and the EU DSA beneficiary and payor are set by the owner on the same settings page (`TenantAdSettings`).
  - Ads and the campaign can be paused and activated from the A/B test view.
  - **Only ad accounts in SEK are supported.** Budgets are sent to Meta in öre (×100), which would be wrong for currencies without two decimals.
  - **Protection against double spending:**
    - Only one publish per campaign runs at a time (a lock in the `RateLimit` table, `withLock` in `src/lib/rateLimit.ts`).
    - A new A/B test is refused while the campaign has ads that can still spend. Pause the running test first.
  - **Partial failures:**
    - If creating the ads fails halfway, the Meta campaign is deleted, which also removes its ad sets and ads.
    - If deleting fails, the campaign is paused instead. The failed publication keeps the `metaCampaignId`, and the error message tells the user to check Ads Manager.
    - If Meta has the ads but saving them in Flöda fails, the Meta campaign is removed the same way.
  - **Disconnecting Meta** first pauses every Meta campaign that can still spend, because Flöda can't control ads without the token. If pausing fails, the disconnect is refused.
  - **Reconnecting:** if Meta's list of ad accounts can't be fetched, the saved ad accounts are kept.
- **Stats** (`insights.ts`):
  - Stats are fetched from Meta **when someone opens Resultat or a campaign's stats**, at most every 15 minutes per publication. There is no background job.
  - Each fetch is saved as a snapshot (`PublicationStat`).
  - The same sync updates ad statuses.
  - If Meta reports that a post or ad no longer exists, and the account it was published from is still connected, the publication is marked as unpublished and is no longer synced.
- **A/B results** (`insightsSummary.ts`, Resultat → A/B-tester): ranks the ad combinations, and the text and image variants. The ranking uses click-through rate, or conversion rate once the test has enough conversions (`MIN_CONVERSIONS`).
- Each `Publication` stores which account it was published from (`accountExternalId`).

### Calendar

Code: `src/lib/calendar/`, `src/database/calendar.ts`, page `/calendar`. Every member can see it.

- **Month view** of everything published: organic posts as single entries, and each Meta Ads A/B test as one bar from start to end (all ads in the test are grouped by `adTestId`). Failed publications aren't shown.
- **Status** is worked out from the publications: *Schemalagd*, *Pågår*, *Pausad*, *Avslutad*, *Publicerad* or *Avpublicerad*.
- Clicking an entry opens details with links to the post and the campaign, and buttons to add that one entry to Google, Outlook or as an `.ics` file.
- **Subscribing** ("Prenumerera"): each workspace has an iCal feed at `/api/calendar/<tenantId>/<signature>.ics` that Apple, Google and Outlook calendars can subscribe to. It covers the past year and the next two years.
  - The feed needs no login. The signature is an HMAC of the workspace ID and `Tenant.calendarFeedVersion`, signed with `NEXTAUTH_SECRET`, so the link can't be guessed.
  - The owner can replace the link ("Byt länk", `POST /api/workspace/calendar/feed`). This increases `calendarFeedVersion`, and the old link stops working.

### Team

- The owner invites people under Team. **Invites aren't emailed:** the app shows a link valid for 7 days, which the owner sends themselves.
- The person opening the link chooses a password and joins the workspace. Someone who already has an account is added immediately.
- The owner can remove members and transfer ownership.

### Admin area (`/admin`)

Only for the super admin.

- **Översikt:** totals, pending address requests, and campaigns per day for the past week.
- **Arbetsytor:** all workspaces. Open, delete, remove members or change owner.
- **Användare:** all users. Delete users.
- **Subdomäner:** approve, decline or assign workspace addresses.
- **AI-förbrukning:** each workspace's AI token usage this month and its monthly limit. Set a limit or make a workspace unlimited (`PUT /api/admin/tenants/[tenantId]/ai-limit`), and filter on workspaces close to their limit.
- **Systeminställningar:**
  - AI model, API key and prompt keywords. The keywords are added to every AI prompt as internal guidance.
  - S3 storage, with a test button.
  - Meta and Threads app credentials. Shows whether each runs from admin settings, `.env` or demo mode, and the redirect URI to register with Meta.

### AI

- The only provider is Gemini (`src/lib/ai/`). Text uses `gemini-3.5-flash-lite` and `gemini-3.8-flash`, falling back between them and retrying on overload. Images use Gemini's image models.
- **Key and model** are chosen in this order: the workspace's own settings (Inställningar → AI), then admin settings, then `.env`.
- **Usage tracking** (`src/lib/ai/usage.ts`, `src/database/aiUsage.ts`): every Gemini call made for a workspace saves its token count in `AiUsage`, as text or image, and whether the workspace's own key was used (`ownKey`).
- **Monthly limits:** the super admin can set a token limit per workspace (`Tenant.aiMonthlyTokenLimit`; empty means unlimited). Only tokens on the platform's key count, so workspaces with their own AI key have no limit.
  - The month follows Swedish time (`Europe/Stockholm`) and resets on the 1st.
  - Creating a campaign, creating an image and rewriting text check the limit first (`resolveAiConfigWithinQuota`). Once it is reached, they fail with a message saying when the limit resets.
  - The workspace sees its usage this month under Inställningar → AI ("Förbrukning").
- The hourly AI rate limits per workspace apply as well. See [Security notes](#security-notes).
- If Gemini can't create an image, the app falls back to **pollinations.ai**, a free external service. The image prompt is sent to it. Remove the fallback in `src/lib/ai/campaignAi.ts` if that isn't acceptable.

## Code structure

```
prisma/schema.prisma      Database schema (the only database definition, no migrations)
src/
  proxy.ts                Maps addresses to workspaces; checks login and admin role
  app/
    tenant/[slug]/        Workspace pages (campaigns, editor, performance, settings, team, ...)
    admin/                Super admin pages
    auth/                 Login, signup, admin setup
    api/                  API routes (see the pattern below)
    privacy, terms, data-deletion   Public pages that Meta requires for app review
    uploads/[...path]/    Serves locally stored images when S3 isn't used
  components/             React components in feature folders:
                          layout, ui, auth, campaigns, workspace, settings, admin
  database/               All Prisma queries (server only), one file per area
  lib/
    ai/                   Gemini calls, prompts, model and key selection, usage limits, secret encryption
    publishing/           Meta, Threads and Meta Ads: connecting, publishing, stats
    graphicalProfile/     Reads brand colours, logos and text from websites
    calendar/             Calendar events, iCal (.ics) output and signed feed links
    domain.ts             Addresses and workspace routing
    storage.ts, s3Storage.ts   Image storage (S3 or local disk)
    safeFetch.ts          Fetches external URLs with SSRF protection
    rateLimit.ts          Rate limits backed by the database
  middleware/auth.ts      Guards: requireTenantUser, requireSuperAdminUser, ...
  validators/             Zod schemas for all input
  utils/
    campaignService.ts, adminService.ts   Typed fetch helpers used by the components
    error.ts, handleRouteError.ts         Error types and API error responses
    styles.ts             Shared Tailwind class strings
```

### How an API route is built

Every route follows the same pattern:

1. Optionally `enforceRateLimit(req, name)`.
2. A guard: `requireTenantUser()` (returns `tenantId`), `requireSuperAdminUser()` or `requireAuth()`. Add `canManageMembers` for owner-only actions.
3. `validateJsonBody(req, schema)` with a schema from `src/validators/`.
4. A function in `src/database/`. Always filter by `tenantId`.
5. Return `NextResponse.json(...)`. In `catch`, `return handleRouteError(req, error, "<Swedish fallback message>")`.

Throw `AppError` (or `badRequest`, `notFound`, `forbidden`, ...) from `src/utils/error.ts` for errors the user should see. The message is shown in the UI, so write it in Swedish.

On the client, components call the helpers in `src/utils/campaignService.ts` or `adminService.ts`. These throw an `Error` with the server's message, which the component shows.

### Security notes

- `src/proxy.ts` only checks that the user is logged in, plus the role for `/admin`. **Every page and API route must check access itself** with the guards in `src/middleware/auth.ts`.
- Secrets in the database are encrypted with AES-256-GCM (`src/lib/ai/secrets.ts`).
- Rate limits (`src/lib/rateLimit.ts`, counted in the database):
  - Signup: 5 per hour per IP.
  - Admin setup: 5 per 15 min per IP.
  - Accepting invites: 10 per 15 min per IP.
  - Login: only failed attempts count. 10 per 15 min per email address and 30 per 15 min per IP; a successful login resets the address's count.
  - AI, per workspace and hour: 20 new campaigns, 40 AI images and 100 text rewrites. This stops open signup from running up the shared Gemini bill. Monthly token limits can be set on top of this; see [AI](#ai).
- **Invites:** a new invite link is never created for someone who has a pending invite to another workspace. The link sets the person's password, so it would also give access to that other workspace.
- **Security headers** (`next.config.ts`): pages can't be shown in frames on other sites (clickjacking), plus `nosniff`, a referrer policy and HSTS.
- **Links** on posts must be real web addresses (`http`/`https`), since they end up in email HTML and ads. Campaign images can only be JPG, PNG or WEBP.

## Conventions

- The codebase is fully TypeScript (`allowJs` is off). Write all new code as `.ts`/`.tsx`, with no `any` or `@ts-ignore` to silence errors.
- Components live in feature folders under `src/components/`. Import them as `@/components/<folder>/<Name>`, also between components.
- UI copy is in Swedish. Code and comments are in English.
- Pages wrap their async content in `<Suspense>`, because `cacheComponents` is on.
- Check every change with `npx tsc --noEmit` and `npx eslint src`.

## Database

The project is pre-production: there is no migration history and no data worth keeping.

- After any change to `prisma/schema.prisma`, run `npm run db:reset` (`prisma db push --force-reset`, which also regenerates the Prisma client). This **wipes all data**. Stop `next dev` first, otherwise Windows locks the Prisma engine file.
- Write the schema for how things should be now. No backfills, compatibility defaults or code paths for older data.
- Don't add `prisma/migrations`. Introduce real migrations only when there is production data to keep. From then on, use `prisma migrate` instead of `db push`.
- A deployed database with data in it can't take a new required column. Either clear the affected table or reset that database before deploying such a change.

## Deploying and going live

### Vercel

- Set all required [environment variables](#environment-variables). `NEXT_PUBLIC_ROOT_DOMAIN` and `NEXTAUTH_URL` must match the deployment's domain.
- Use S3. Vercel doesn't keep files written to its disk.
- Keep Fluid Compute on. AI and publishing routes set `maxDuration = 300` (5 minutes), which is over the 60-second limit without it.

### Going live checklist

Going live needs no code changes. Set the following, then redeploy.

1. **Domain:** add your own domain in Vercel, both `example.com` and the wildcard `*.example.com`. Set `NEXT_PUBLIC_ROOT_DOMAIN=example.com` and `NEXTAUTH_URL=https://example.com`.
2. **Workspace addresses:** set `NEXT_PUBLIC_TENANT_ROUTING=subdomain`. A workspace at `/w/<slug>` then lives at `<slug>.example.com`, with the same slug.
3. **Admin email:** set `RESEND_API_KEY` and `EMAIL_FROM` with a verified sending domain.
4. **Storage:** configure S3. To give light, transparent logos a dark background, also allow `GET` from your domain in the bucket's CORS settings.
5. **Direct publishing:** add the Meta and Threads app credentials, and register the redirect URIs shown in admin settings with each app. The Meta app needs the permissions listed in `META_SCOPES` (`src/lib/publishing/meta.ts`) and must pass Meta's app review.
6. **Secrets:** use new, strong values for `NEXTAUTH_SECRET` and `AI_KEY_ENCRYPTION_SECRET`, and keep both unchanged afterwards. Changing `NEXTAUTH_SECRET` breaks every calendar subscription.
7. **AI limits:** set a monthly token limit per workspace under Admin → AI-förbrukning, so no single workspace can run up the shared Gemini bill.
8. **Database:** when there's data worth keeping, stop using `db:reset` and start using Prisma migrations.

## Known limitations

- **Stats only update when someone views them.** Without visits, stats aren't fetched. A scheduled job (e.g. Vercel Cron calling the sync) would be needed for regular updates.
- **Path mode and several workspaces:** API calls use the workspace in the `floda-workspace` cookie, which is the one opened most recently. With two workspaces open in different tabs, the older tab acts on the newer workspace. Subdomain mode doesn't have this problem.
- **No emails except admin verification.** Team invites and password resets for ordinary users aren't emailed.
- **Image fallback to pollinations.ai** sends image prompts to an external service. See [AI](#ai).
- Locally stored images under `/uploads/` are public to anyone with the URL.
- **Website scraping and DNS rebinding:** `safeFetch` checks a site's address before fetching, but the connection resolves the name again. A domain that changes its address between the two lookups could reach an internal address. Fix by connecting to the checked address (a `lookup` function in the connector).
- **Large responses from scraped sites** are read into memory in full before being cut down. They should be streamed with a size limit.
- **AI limits are checked before a call, not during it.** A workspace just under its limit can still start a campaign, so the limit can be passed by one call's worth of tokens. Images from the pollinations.ai fallback aren't counted.
- **Calendar feed links give access without login.** Anyone with the link can see the workspace's campaign titles and publishing schedule. The owner can replace the link if it leaks.
- **Organic posts and timeouts:** if Meta publishes a post but answers after the 30-second timeout, Flöda records it as failed, and a retry posts it twice.
