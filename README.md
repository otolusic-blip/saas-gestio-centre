This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Account types and onboarding

- Independent teachers can register at `/registre`. Registration creates a private personal workspace with an agenda and gradebook.
- Public personal registration currently does not verify email ownership; configure an email provider before relying on verified email identities.
- School, family, and student memberships are created by centre administrators; the platform console creates centres and their first administrator. Imported memberships remain inactive until their one-time activation link is used.
- There is no email delivery provider configured yet. Centre administrators must distribute activation links privately; links expire after seven days. Existing account holders must sign in before accepting a new centre membership.
- To grant an existing account access to the internal platform console, use `npm run platform:grant -- person@example.com`. The account must already exist and have an activated password.

## Centre CSV imports

Centre administrators can import teachers, students, families, groups, and subjects from `/administracio/importacio`. Import one CSV per data type, use the downloadable template, validate the preview, and then confirm the atomic import. Family rows reference existing student codes separated by semicolons in `codisAlumnes`.

## Database schema changes

The personal-workspace schema was applied to the configured Neon database using the additive SQL migration at `prisma/manual-migrations/20261208_personal_workspaces.sql`. Apply it once to other databases that already have the current global-account schema:

```bash
npx prisma db execute --file prisma/manual-migrations/20261208_personal_workspaces.sql --schema prisma/schema.prisma
```

The migration adds tables and relations; it does not remove existing centre or account data.

The administration module also supports a multi-level subject catalog and centre-defined subject groupings. If the enrollment/group migration has not already been applied, run it once, then apply the catalog-fields migration before deploying the updated schema:

```bash
npx prisma db execute --file prisma/manual-migrations/20261209_subject_enrollment_groups.sql --schema prisma/schema.prisma
npx prisma db execute --file prisma/manual-migrations/20261209_legacy_subject_catalog_fields.sql --schema prisma/schema.prisma
npx prisma db execute --file prisma/manual-migrations/20261209_group_splits_and_subgroups.sql --schema prisma/schema.prisma
```

The administration page configures the subject catalog only; student enrollment and coordinator review belong in the student/coordinator workflows. Subjects marked as whole-group are assigned to class groups at the selected level.

Centre management is organized into general settings, class-group creation, and module activation. Group creation supports I3-I5, primary, ESO, and batxillerat levels, with automatic A-Z names or custom group names. Each level can also define group splits and selectable subgroups; students can be assigned to a configured split, and subjects can be marked as whole-group or split-based. Reducing configured groups or removing splits assigned to students is blocked to protect existing assignments.

Transversal competencies are not subjects in the catalog. Administrators can select them as assessable competencies when adding subjects (including subjects in a subject grouping) or editing an existing subject. A matriculable subject can be available to the whole level or restricted to selected class groups; this scope is stored using the existing subject-to-group relation.

## Learn More

To learn more about Next.js, take a look at the [Next.js Documentation](https://nextjs.org/docs).

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Calendar OAuth setup

Set these server-side environment variables before enabling Google Calendar or
Microsoft Outlook Calendar connections:

- `APP_URL` (recommended), `AUTH_URL`, or `NEXTAUTH_URL`: the application
  origin, such as `https://app.example.org`
- `AUTH_SECRET`: the NextAuth signing secret
- `CALENDAR_TOKEN_ENCRYPTION_KEY`: a private 32-byte key, encoded as base64 or
  64 hexadecimal characters. Generate one with `openssl rand -base64 32`.
- `GOOGLE_CALENDAR_CLIENT_ID` and `GOOGLE_CALENDAR_CLIENT_SECRET`
- `MICROSOFT_CALENDAR_CLIENT_ID` and `MICROSOFT_CALENDAR_CLIENT_SECRET`
- `MICROSOFT_CALENDAR_TENANT_ID` (optional; defaults to `common`)

Register these redirect URIs with the corresponding OAuth applications, using
the configured application origin:

- `<application-origin>/api/calendars/callback/google`
- `<application-origin>/api/calendars/callback/microsoft`

Google needs the `openid`, `email`, and read-only Calendar API scopes. Microsoft
needs delegated `User.Read`, `Calendars.Read`, and `offline_access` permissions.
The application stores OAuth tokens encrypted with AES-256-GCM and requests
read-only calendar access. Calendar connections require the schema migration
`prisma/manual-migrations/20261208_calendar_oauth_connections.sql`.
