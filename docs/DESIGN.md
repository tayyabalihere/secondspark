# SecondSpark â€” design source

## Local architecture

```mermaid
flowchart LR
  Browser[Browser: React UI] -->|same-origin HTTP /api| Vite[Vite :5173]
  Vite -->|local proxy| API[NestJS :3000]
  API --> Prisma[Prisma data layer]
  Prisma --> DB[(PostgreSQL :5433)]
  API --> Files[.local/uploads]
  Worker[Minute-based reminder worker] --> API
```

All components run on the same PC. HTTP-only cookies identify database-backed sessions. The frontend never connects directly to PostgreSQL or reads arbitrary local files. Only the protected download route accesses uploaded resources. Normal local serving uses Vite's API proxy, including after a build.

## Data model

The concept's Team is represented by a project's Membership records; there is no redundant one-to-one Team table. Technologies and skills are PostgreSQL string arrays rather than separate join tables. This supports the local coursework scope but does not provide a canonical skill taxonomy.

```mermaid
erDiagram
  User ||--o{ Project : owns
  User ||--o{ Session : authenticates
  User ||--o{ Membership : joins
  Project ||--o{ Membership : contains
  User ||--o{ CollaborationRequest : applies
  Project ||--o{ CollaborationRequest : receives
  Project ||--o{ Milestone : plans
  Project ||--o{ Task : tracks
  Milestone o|--o{ Task : groups
  User o|--o{ Task : assigned
  User ||--o{ Favorite : saves
  Project ||--o{ Favorite : bookmarked
  User ||--o{ ProjectReport : reports
  Project ||--o{ ProjectReport : concerns
  User ||--o{ Notification : receives
  Project ||--o{ Attachment : stores
  User ||--o{ Comment : writes
  Project ||--o{ Comment : discusses
  User ||--o{ Activity : performs
  Project ||--o{ Activity : records
```

## Data dictionary

| Entity | Keys and important fields | Notes |
|---|---|---|
| User | PK id; unique email; passwordHash, recoveryHash, skills, role, suspended | Never return hashes through API |
| Session | PK hashed token; FK userId; expiresAt | Raw token is only in cookie |
| Project | PK id; FK ownerId; status, recruiting, progress, capacity, agreementText/version, visibility | Owner progress is historical/manual |
| CollaborationRequest | PK id; FKs projectId/userId; unique project/user pair; status, agreement snapshot/version/time | Reuses withdrawn/removed record on reapplication |
| Membership | PK id; FKs projectId/userId; unique pair; role, joinedAt | Owner included in capacity |
| Task | PK id; FKs projectId, nullable assigneeId/milestoneId; status, dueAt | Milestone deletion unlinks tasks |
| Milestone | PK id; FK projectId; status, dueAt | Completion checks linked tasks |
| Favorite | Composite PK userId/projectId | Persistent bookmark |
| Notification | PK id; FK userId; nullable unique dedupeKey; readAt | Reminder deduplication |
| ProjectReport | PK id; FKs userId/projectId; reason, status, resolution | Admin review preserves record |
| Attachment | PK id; FK projectId; uploadedBy, filename, unique storedName, size | Bytes in protected local directory; uploadedBy is an audit string |
| Comment | PK id; FKs userId/projectId; text, createdAt | Team discussion |
| Activity | PK id; FKs userId/projectId; action, createdAt | Latest 50 shown in project history |
| Category | PK name; active | Project stores category name; API validates active choices |
| Setting | PK key; value | Currently registrationOpen |

Exact defaults, relationships, indexes and cascading rules are defined in `apps/api/prisma/schema.prisma`. They take precedence over this summary.

## DFD context

```mermaid
flowchart LR
  Student[Student / owner / member] -->|profiles, listings, applications, work updates| System((SecondSpark))
  System -->|projects, team data, notices| Student
  Admin[Administrator] -->|moderation decisions and settings| System
  System -->|reports, accounts and activity| Admin
```

## DFD level 1

```mermaid
flowchart LR
  U[Student] --> A((Account management))
  A <--> D1[(Users and sessions)]
  U --> P((Project discovery and management))
  P <--> D2[(Projects and categories)]
  U --> C((Collaboration and team access))
  C <--> D3[(Requests and membership)]
  C --> N((Notifications))
  U --> W((Tasks milestones and resources))
  W <--> D4[(Work discussion and local files)]
  W --> N
  N <--> D5[(Notifications)]
  M[Administrator] --> R((Moderation and settings))
  U -->|report| R
  R <--> D6[(Reports and settings)]
  R --> D1
  R --> D2
```

## Interface structure and wireframe source

```text
Desktop
+-------------------+----------------------------------------------------+
| SecondSpark       | Workspace / current section       Refresh / Notice |
| Explore           +----------------------------------------------------+
| My workspace      | Heading                         Publish project    |
| Saved / Matches   | Intro / filter controls                           |
| Notifications     | [Project card] [Project card] [Project card]       |
| Profile / Reports |                                                    |
| Admin (if admin)  | Project: Overview | Work | Resources | Discussion  |
| Local / Account   | Work: Milestones, deadlines and three task columns |
+-------------------+----------------------------------------------------+

Narrow layout: icon navigation rail, stacked content panels/cards,
wrapped filters and actions, scrollable modal forms and admin tables.
```

Representative UI screenshots are saved as `preview.jpg` and `admin-preview.jpg` in the workspace. Those are implementation screenshots, not original preimplementation wireframes. The wireframe above is a structural source; a separately reviewed Figma package has not been produced.

## UML package

Editable PlantUML source is in `docs/diagrams/`: use cases, class, activity, sequence, state, component and deployment. Render these with an approved PlantUML tool if required by the teacher. Rendered PNGs are in output/diagrams and the reviewed final report is in output/submission.

## Discovery extension architecture

`apps/api/src/discovery.ts` handles insights, stories, related projects, account-deduplicated view tracking, owner analytics and showcase images. `apps/web/src/discovery.tsx` contains the corresponding screens; `discovery-list.ts` centralizes recruitment availability and sorting. Existing API role checks and URL input validation are reused.

Project adds abandonmentReason, blockers, revivalGoal, repositoryUrl, demoUrl, videoUrl and story fields. ProjectImage relates screenshots to Project and stores only file metadata in PostgreSQL. ProjectView has composite primary key (projectId, userId), relates to Project/User and stores firstViewedAt. Both cascade when their parent fixture/project is deleted. There are now four migrations; apply with migrate deploy, without resetting data.

Story text is sanitized out of public listings and nonowner detail/workspace/similar responses unless published on a completed public visible project. Gallery image delivery rechecks current access rather than trusting a previously issued image URL. Upload filenames are never used as storage paths; generated filenames and explicit image content types protect the local file boundary. Listed showcase images are public presentation assets, while Resources remains team protected.

The 19 November rendered UML/report/deck are historical delivery snapshots. The extension above and Prisma schema describe the new fields and tables.

## Private chat and Founder extension

`apps/api/src/chat.ts` exposes authenticated inbox, unread, start, message history/send, read-cursor and block operations. Every conversation operation verifies one of its two participants; administrator status provides no bypass. Conversation stores ordered participant IDs and a unique pair/context key, optional project relation plus title snapshot, per-participant read cursors and last-message time. DirectMessage uses an increasing sequence, sender ID, text, timestamp and a per-thread/sender retry UUID. UserBlock applies across threads between an account pair.

Conversation IDs reference User twice; DirectMessage references Conversation and sender; UserBlock references blocker and blocked user. User deletion cascades test conversations/messages/blocks. Project deletion sets conversation.projectId null and preserves correspondence/title snapshot while its users exist. Team removal/archive does not delete private correspondence or change resource permissions.

The React Chats screen polls messages approximately every two seconds and inbox approximately every 2.5 seconds; a five-second global poll updates the navigation unread badge. History uses sequence cursors in pages of 50; incremental polling is scoped to the conversation. Retry IDs plus bounded retries for transaction conflicts avoid duplicate or lost simultaneous sends. Read cursors update conditionally so overlapping requests cannot move them backwards. Old in-flight history/send responses cannot append into a different selected conversation.

The fifth additive migration creates Conversation, DirectMessage and UserBlock and promotes existing STUDENT owners to FOUNDER. New project creation and Founder/Student profile changes check ownership within serializable transactions. Application authorization continues to use ownerId/membership/admin rules rather than the Founder label.

## Charcoal and lime visual system

The 29 November visual update uses background #202320, primary accent #D1FF8A, pale foreground text and translucent charcoal panels with 23–34px corner radii. Shared visual tokens and responsive overrides live in theme.css, imported last. The hero uses native CSS gradients and translucent layers. Lime outgoing chat messages and dark incoming messages reuse the existing chat component and message API.

A new small-screen quick-navigation bar exposes four main destinations and a complete-menu drawer; the existing authorized navigation list is reused inside the drawer. CSS hides the desktop sidebar at widths up to 760px, exposes an icon rail between 761–1000px, and retains full labels on larger screens. Form modals layer above the drawer and bottom navigation. Escape/focus restoration and reduced-motion styling are included. No database schema or business permission changes were made for this redesign.


## Motion polish - 29 November 2026
Public reference: https://animmasterlib.dev/ (scroll, mouse, hero and page-transition galleries). Its component code requires PRO access; SecondSpark uses original local CSS and browser APIs, with no copied component code, new dependencies or CDN assets.

- Staggered hero text entrance, finite hero glow and plan entrance.
- Once-per-mounted-card scroll reveals for projects, metrics and selected discovery cards; content remains visible without animation support.
- Fine-pointer lime spotlight on hero/project cards and gentle tilt on the decorative hero plan. Pointer state clears on leave, scroll, cancellation and window blur.
- Short view fade on workspace navigation/project changes, plus modal, toast and mobile drawer entrances. Views are not remounted for effects, and chat polling does not replay them.
- Reduced-motion preference disables motion; keyboard focus cancels an active reveal containing the focused control. Observers, animation frames and listeners are cleaned up.

Validation: frontend production build; browser checks at 1440x1000 and 390x844; hero pointer coordinates updated; cards settled at opacity 1/transform none; project navigation and edit-modal Escape worked; chat search retained its value across polling; mobile drawer opened/routed/closed; no horizontal overflow at either size and no browser console errors observed. Reduced-motion handling was code-reviewed; OS preference switching was not performed. Existing project content was preserved. Screenshot: docs/evidence/motion-mobile.jpg.


## Interface refinement - 29 November 2026
Preserved the charcoal/lime identity and existing motion while refining navigation, hierarchy and discovery.
- Compact Explore heading; clearer hero actions, including a working revival-stories link.
- Quieter sidebar selection, consistent corners, typography, form surfaces and modal/chat styling.
- Shared metric strip and a grouped discovery toolbar; native keyboard-operable More filters disclosure shows the active advanced-filter count.
- Category-based decorative covers when no screenshot exists, distinct project statuses, founder avatars and compact progress information. Descriptions are visually limited to three lines on cards; the full description remains in project details.
- Added aria-current to current workspace navigation; kept focus outlines and reduced-motion behavior. Hot reload disposes the React root before recreation.

Validation: production frontend build passed; search found LeafLens, Technology=Python filtered correctly, Clear filters restored all 3 projects. Browser layout checks at 1440, 820 and 390 pixels found no horizontal overflow. Mobile menu/profile navigation and project modal/Escape worked; the hero stories action opened Revival stories. No project/account data was changed during these checks. Images: docs/evidence/pro-ui-desktop.jpg and pro-ui-mobile.jpg. Historical hot-reload root warning was addressed; broader API regression suites were not rerun for this UI-only change.


## Creative pastel direction - 29 November 2026
Current visual direction now follows the user's latest light mobile reference, superseding the earlier charcoal/lime appearance.
- Light canvas, lavender hero, original CSS sculptural rings, rounded bold headings, personalised greeting/date and dark mobile navigation dock.
- Warm yellow, soft blue and pink project cards with retained screenshot support and working project/search/filter controls.
- Light forms, profiles, project workspaces, chat, notifications and moderation surfaces; adjusted secondary text for readability, plus non-repeating select chevrons.
- Local CSS visuals and system fonts: no paid services, external fonts, runtime image downloads or new dependencies. Existing finite motion and reduced-motion handling retained.

Verification: production web build passed. Browser checks found no horizontal overflow at 320, 390, 820 and 1440 pixels. Search found LeafLens; Technology=Python returned one project; clearing filters restored three projects. Profile and chat navigation worked; CampusConnect details loaded and its edit modal opened/closed with Escape. Select chevrons reported no-repeat. No project content was changed. Full API suites and admin workflows were not rerun for this visual update. Screenshots: docs/evidence/creative-mobile.jpg and creative-desktop.jpg.


## Black / electric violet direction - 29 November 2026
The latest user reference supersedes the light/pastel look: near-black canvas, electric violet (#5b13ff), paper-white controls and coral/yellow project accents. Updated hero typography/copy and local sculptural colours; added circular violet sidebar decoration, high-contrast discovery controls and a white mobile dock with violet selected state. Profile, forms, chat and workspace surfaces use the same palette. Existing animations/reduced-motion behavior remain.

Verification: web production build passed. Browser layouts at 320, 390, 820 and 1440 pixels had no horizontal overflow. Search for LeafLens returned one card; Technology=Python filtered correctly; Clear filters restored three cards. Mobile menu/profile and chat navigation worked. CampusConnect detail and edit modal loaded; Escape closed the modal. Select background repeat was no-repeat. No console errors were observed in this check. Existing data preserved; local services restarted for preview. Broader API/admin regression suites were not rerun for this visual change. Current screenshots: docs/evidence/violet-mobile.jpg and violet-desktop.jpg.


## Render and Supabase support - 1 December 2026
Implemented opt-in production deployment while preserving the local runner:
- Combined React static build and Nest API serving; API routes remain separate from SPA fallback and dotfile paths are denied.
- Render PORT / 0.0.0.0 binding, exact HTTPS origins, immediate-proxy trust, Secure/HttpOnly/SameSite cookies, matching logout flags, readiness checks and bounded auth-attempt state.
- Shared local/private Supabase storage adapters for team resources and screenshots; modern server secret and legacy service JWT authentication; private-bucket validation, timeouts and generic errors. Protected bytes are proxied only after existing app authorization, never exposed via public bucket/signed URLs.
- Six checked-in migrations in total: the latest additive migration enables RLS for all 20 app tables and migration metadata. Prisma owner sessions retain access; browser/non-owner readers receive no policies.
- render.yaml Free Node service, environment examples, migration/start script with graceful signal forwarding and separate administrator initialization. Production demo seeding is blocked. Existing local passwords/projects were not reset.
- Full provider/account/env/deploy/troubleshooting instructions are in README, section Free online deployment.

Validation: frontend/backend build passed; 3 existing backend unit tests and 5 cloud tests passed. Production smoke: 35 assertions passed against a local Supabase REST-compatible fixture, including combined static/API routing, Secure cookies, origin rejection, resource/screenshot permissions, cloud-adapter file bytes across API restart, deletion and non-owner SQL denial under RLS. Local original workflow integration, 127 platform, 3 discovery unit, 79 discovery and 129 chat/Founder assertions passed after the storage/RLS changes. Fixtures were cleaned. Real Supabase credentials, actual Render deployment, Internet TLS and live-provider restart persistence have not been tested; those require account setup. No repository push, cloud project or paid resource was created.
