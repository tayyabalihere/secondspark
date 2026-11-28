# SecondSpark

Student project revival and collaboration platform for an offline university demonstration. React + TypeScript, NestJS, Prisma and portable PostgreSQL. No paid hosting or online database is used.

## Run on this PC

```powershell
cd 'E:\SCD Project'
npm.cmd run dev
```

Open http://127.0.0.1:5173/ in a browser. The command starts PostgreSQL on 5433, NestJS on 3000, and Vite on 5173, all bound to loopback. Keep the terminal open. To stop cleanly, run `npm.cmd run stop` in another terminal and wait for the first terminal to finish. Ctrl+C is also supported. Do not launch multiple instances on the same ports.

## First installation or upgrade

Node.js 22.12+ is required (this PC uses Node 24). Download packages once with internet; normal operation is offline.

```powershell
npm.cmd install
npm.cmd run setup
npm.cmd run dev
```

Stop the running app before setup. Setup creates `apps/api/.env` if absent, initializes `.local/postgres` only if missing, applies checked-in migrations using `prisma migrate deploy`, and seeds missing demo records. It does not reset or overwrite existing projects/accounts. Environment credentials are local demo credentials. Keep `.env` and `.local` out of Git.

## Demo accounts

| Account | Email | Password |
|---|---|---|
| Owner | ali@secondspark.local | Spark123! |
| Contributor | ahmed@secondspark.local | Spark123! |
| Administrator | admin@secondspark.local | Admin123! |

Existing passwords and project changes are preserved by seeding. Use separate browser profiles or different browsers to demonstrate two roles. Private windows in the same browser may share a session.

## Implemented modules

- **Accounts:** register/login/logout, editable name/bio/university/skills/portfolio URL, password change, offline recovery key, account deactivation and administrator reactivation. Password changes revoke all sessions. Recovery keys are shown once, stored hashed, and consumed after use. A user who loses both password and recovery key needs a separately defined administrative recovery process; the app does not claim to send email.
- **Projects:** create, edit, draft, publish, active/on-hold, complete, cancel and archive/restore; technologies, required skills, difficulty, capacity, work lists and recruitment controls. Drafts/archives are visible in the team's workspace, excluded from discovery.
- **Discovery:** text search, category, technology, required-skill and difficulty filters; favorites; exact skill-overlap recommendations. Required skills are used for matching, falling back to technologies. This is deterministic matching, not an AI model.
- **Collaboration:** apply, withdraw, accept/reject, duplicate checks, owner-only approval and serializable capacity checks (owner counts toward capacity). Contribution terms, version, acceptance time and a snapshot are stored with each application. Terms cannot change after collaborators join. Changing terms before that withdraws pending requests so applicants can review the new terms.
- **Teams:** owner, maintainer, contributor and viewer permissions; owner-only role assignment/removal; removed members lose task/file access and assigned work becomes unassigned. Activity history shows the latest 50 recorded actions. Roles are predefined permission sets, not arbitrary custom permission editors.
- **Work:** milestone CRUD/completion, task CRUD/assignment/status, deadlines and linked milestones. Only owner/maintainer can edit task details; an assigned contributor can update task status. Milestones cannot complete with unfinished tasks; projects cannot complete with unfinished tasks or milestones. Owner-reported historical completion and calculated tracked-task completion are shown separately.
- **Resources:** team discussion, protected local uploads/downloads (PDF/TXT/MD/PNG/JPG/ZIP, maximum 2 MB each). Resources are not exposed as a public static folder.
- **Notifications:** application, assignment, project/milestone updates, read/unread state and deadline reminders. A minute-based worker runs only while the app is running and catches up on restart. Due-soon means within 24 hours; overdue and due-soon notices are deduplicated per deadline/recipient.
- **Administration:** user suspension/reactivation, project hide/restore, complaints/reports and resolution notes, active/inactive categories, registration settings, counts and recent platform project activity. Hiding preserves records; restoring leaves recruitment closed for the owner to reopen.
- **Portfolio:** member roles and completed assigned-task counts on public projects. Private projects, drafts and archives are excluded. A revival snapshot shows owner progress, team vacancies, recruitment and recent project update; no unvalidated combined numeric revival score is claimed.

## Visibility and ownership

Public and portfolio-excluded projects retain a discovery listing. Unlisted projects stay outside discovery, skill matches and public portfolios and can be shared with a project link. Logged-in link holders can apply; unlisted does not mean an invitation-only secret. Task details, discussion and resources are restricted to team members, with explicit administrator oversight. The administrator can view reported/hidden records. Membership and recorded conditions do not automatically transfer intellectual property and are not a legal ownership verification service.

## Discovery and revival update — 23 November 2026

- Project forms now save why a project paused, specific blockers and a revival goal. Older projects keep their existing values and can add these details through Edit project.
- Showcase supports repository, live-demo and demo-video links plus up to six local PNG/JPEG/WebP screenshots (2 MB each), captions and owner-controlled removal. Screenshots are stored in `.local/uploads` alongside resources and included in stopped backups. Listed screenshots are public; unlisted screenshots require login, and draft/archived/hidden screenshots follow project access checks. Upload private team documents to Resources instead.
- Completed public projects can publish owner-written revival stories: starting point, solution, outcome and lessons. Team attribution is derived from current membership. Owners can save private drafts and unpublish stories. Hidden, unlisted, portfolio-excluded, draft and archived projects never appear in the story collection. These are owner accounts of outcomes, not independent verification.
- Discovery offers Needs contributors and Successfully revived collections plus Recently added, Recently updated and Most open places sorting. Skill matches retain their skill-overlap ordering. Project cards show the first screenshot, required skills and real recruitment availability.
- Similar projects use shared technologies/skills and category with visibility exclusions; no remote AI service is involved.
- Project owners get distinct signed-in visitors, first visits in the last 30 days, current saves and application records by status. Repeat opens are deduplicated per account/project; owners, admins and anonymous browsing are not counted. Counts start at installation of this update; no historical visits are fabricated.
- Community insights show real listed-project, completed-project and recruiting/open-place counts, grouped by category and technology. Groups link to filtered discovery. Counts exclude unlisted, draft, archived and hidden projects; technology groups overlap.
- The public introduction and Getting started guide explain discovery, applying and publishing. A selected project is restored after login.

New checks: `npm.cmd run test:discovery` runs three listing-rule unit tests and the separate discovery API acceptance suite. Apply all five checked-in migrations with `npm.cmd run setup` after installing dependencies while the app is stopped; no reset is required.

The Word/PDF/PPTX exports dated 19 November describe the original delivery snapshot. This feature update is documented here, in SRS/DESIGN/TEST_PLAN and current source/evidence. `SecondSpark Updated Source.zip` is the current source handoff; the original submission ZIP remains the earlier snapshot.

## Private chats and Founder accounts

Registration and My profile support Student and Startup Founder account types. Creating a project automatically makes a Student its Founder; existing owners were migrated to Founder without changing project ownership, IDs or passwords. Owners remain Founders while they own any projects. Founders may still contribute to other projects. Account type never grants ownership of another project or administrator access.

Use **Chat with founder** on a project before applying or after joining. Owner names open public profiles; contributor/team profiles offer a chat button, and owners can contact applicants directly from Applications. **Chats** in the sidebar collects your conversations, searchable by person/project and filterable to Startup founders or unread threads. Profile conversations and individual project conversations have separate threads; the same pair/project reuses its existing thread.

Messages refresh automatically while the app is running (approximately every two seconds in an open conversation). The inbox includes unread counts and message previews; outgoing messages show Sent/Read. Older messages load in pages of 50. Opening a conversation marks loaded messages read when the page is visible. Text drafts are retained per conversation while the Chats screen stays open. Messages themselves persist in local PostgreSQL across restarts.

Private conversations require participation on every API operation, including when the current account is an administrator. Chat does not grant project/team/file access. Existing conversations remain available after membership removal or project completion/archive; new project conversations still require current project access and must include the original owner. Blocking an account prevents messages in both directions across all threads until the blocker unblocks. Suspended/deactivated accounts cannot send, and users cannot message a suspended peer. Blocks preserve history.

Messages allow 1–4000 characters; sends are limited to 30 per minute per sender. Retry IDs prevent duplicates; bounded transaction retries handle simultaneous sends. No external chat provider, cloud database or paid service is used. This is participant-restricted local text chat, not a claim of end-to-end encryption or a public internet deployment.

Run `npm.cmd run test:chat` for private-chat and Founder acceptance checks. Apply all five migrations using `npm.cmd run setup` while the app is stopped after installing dependencies. The current source handoff is `output/submission/SecondSpark Updated Source.zip`.

## Checks

`npm.cmd run dev:offline` starts the app with non-local Node networking denied, without changing Windows network settings. `npm.cmd run test:restore` requires the app stopped and restores a separate cluster on 5434. `npm.cmd run test:performance` uses 100 temporary fixture projects while the app is running.

```powershell
npm.cmd run build
npm.cmd run test
```

With the app running:

```powershell
npm.cmd run test:integration
npm.cmd run test:platform
```

The base integration suite covers the original workflow. The expanded suite checks lifecycle, role boundaries, milestones/deadlines, matching, favorites, agreement records, recovery/revoked sessions, protected resources, reports, moderation, category/settings changes, deduplicated reminders and simultaneous approvals for the last team place. Test records use unique names; cleanup targets only IDs created by that execution. It temporarily exercises the registration setting and restores its previous value.

Browser QA covers the profile screens, administrator dashboard/settings, responsive discovery and filters. Independent-session collaboration, admin resolution, network-guard offline operation and isolated restore were also rehearsed. See `docs/TEST_PLAN.md` and `docs/VALIDATION.md` for scoped results. These checks do not establish production performance or security certification.

## Viva walkthrough

1. Start the app, log in as Ali, and publish or edit a project. Add required skills, work lists and contribution conditions.
2. Use Ahmed in a separate browser, view matching projects, save a favorite, accept conditions and apply.
3. As Ali, review the application and accept it. Show that capacity includes the owner.
4. Add a milestone, a deadline and a task assigned to Ahmed. As Ahmed, update status and post a discussion message.
5. Upload a small team resource; verify an unrelated account cannot download it.
6. Complete task and milestone, then complete the project. Archive it and show it remains in My workspace.
7. Submit a report as a student; log in as administrator to review/resolve, hide/restore, and suspend/reactivate a test account.
8. Stop and restart the app; saved records persist.

## Data and backup

Database files: `.local/postgres`. Resource files: `.local/uploads`. Source-only/Git copies exclude both. Stop the app fully before copying both directories for a physical backup. Restoring database files requires the same PostgreSQL major version. Never copy a live database directory or delete `.local` to restart the demo. Store backups outside `.local/postgres`.

## Existing PostgreSQL alternative

Set your own local `DATABASE_URL` in `apps/api/.env`, apply `db:generate`, `db:migrate`, and `db:seed`, then use `npm.cmd run dev:external-db`. This does not start portable PostgreSQL. The portable runner's settings always target its own 5433 database, so do not mix these configurations.

## Project notes

Academic source documentation is in `docs/`. UML files are editable PlantUML sources; the design guide includes Mermaid ER/data-flow views. Final Word/PDF report and the viva presentation are in `output/submission`; 10 rendered diagrams are in `output/diagrams`. Executed checks are recorded in docs/evidence and docs/VALIDATION.md. Interviews, survey results and teacher approval are not fabricated. The report follows the supplied concept structure rather than an unavailable institution-specific rubric.

Payments, code execution/hosting, automatic bug fixing, real email verification and public deployment are excluded from this offline demonstration. No paid services or external runtime assets are required.
