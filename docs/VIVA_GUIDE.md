# SecondSpark viva guide

## Run and accounts

From `E:\SCD Project`, run `npm.cmd run dev`, then open `http://127.0.0.1:5173/`.

| Role | Email | Password |
|---|---|---|
| Owner | ali@secondspark.local | Spark123! |
| Contributor | ahmed@secondspark.local | Spark123! |
| Admin | admin@secondspark.local | Admin123! |

For independent sessions, use separate browser profiles/apps, or the tested host-isolated sessions `http://127.0.0.1:5173/` and `http://localhost:5173/`. Cookies are separate for those hostnames. Do not log both users into tabs on the same hostname.

## Demonstration sequence

1. Owner publishes a new active project with skills, work lists, capacity and contribution conditions. Use a fresh demonstration project so existing records remain unchanged.
2. Contributor fills profile/portfolio URL, filters discovery, saves a favorite, reviews conditions and applies.
3. Owner opens Applications, reviews the student's portfolio link and accepts. Team size includes the owner.
4. Owner creates a milestone, deadline and linked task assigned to the contributor.
5. Contributor opens My workspace and updates assigned task status through In progress and Done. Contributor cannot see owner controls.
6. Owner refreshes work, completes milestone, then completes the project. The work lists and completion state update.
7. Student reports the demonstration project. Admin reviews it and records a resolution; the student sees that outcome in My reports.
8. Optionally show role demotion, unlisted sharing or protected team resources on a separate active demo project.
9. Stop with `npm.cmd run stop`. Restart and show persisted records.

## Questions and short answers

**Why PostgreSQL?** The data is relational: projects, owners, members, requests and tasks need consistent references and transactions.

**Why NestJS?** It organizes API routes, guards and validation around the application's modules. React handles the browser UI and Prisma handles typed database access.

**How do you stop an overfilled team?** Approval rechecks membership and capacity inside a serializable transaction. A conflicting last-seat approval returns an error rather than creating another membership.

**How does ownership work?** The original owner remains a project field. Applications record the contribution-condition snapshot, version and acceptance time. Membership never automatically changes ownership.

**What is smart matching?** Exact case-insensitive skill overlap, using required skills and falling back to technologies. It is a deterministic rule, not an AI claim.

**Does it run offline?** The installed application serves local assets and uses local PostgreSQL. The enforced-offline rehearsal blocks non-local Node sockets/DNS. Visiting an external portfolio website itself still needs internet.

**How is recovery offline?** Users generate and privately save a one-time recovery key. Successful reset consumes it and revokes sessions. No email delivery is claimed.

**What is private versus unlisted?** Private excludes a listed project from public contributor portfolios. Unlisted also excludes discovery/matching and allows access through a shared link after login. Tasks, discussion and resource downloads require team membership in either case.

**What remains future product scope?** Institutional email verification, invitation-only secret listings, arbitrary custom permission editors and production/cloud deployment hardening. These are explicit scope choices, not unfinished parts of the local demo.

## Before the viva

- Install dependencies and run setup before losing internet access.
- Keep the local database and uploads backup together.
- Run the build, unit and integration commands in README.
- Read the final report and presentation in `output/submission`.
- Replace generic cover details with university/student details if your department requires them; no names or roll numbers have been invented.
