@AGENTS.md

# Campaign Creator (Flöda)

## Database

The app is pre-production: there is no migration history and no data worth keeping.

- After **any** change to `prisma/schema.prisma`, reset the database: `npm run db:reset`
  (`prisma db push --force-reset`, which also regenerates the Prisma client). Stop `next dev` first, otherwise Windows locks the Prisma engine file.
- Write the schema for how things should be **now**. No backfills, compatibility defaults, or code paths for older data.
- Don't add `prisma/migrations`. Introduce real migrations only when there is production data to keep.

## Code

- The codebase is fully TypeScript (`allowJs` is off). Write all new code as `.ts`/`.tsx`; no `any` or `@ts-ignore` to silence errors.
- Components live in feature folders under `src/components/` (`layout`, `ui`, `auth`, `campaigns`, `workspace`, `settings`, `admin`). Import them as `@/components/<folder>/<Name>`, also between components.
- Check with `npx tsc --noEmit` and `npx eslint src`.
- UI copy is Swedish.
