# Validation record â€” 19 November 2026

Executed on the local Windows installation. Evidence files are in docs/evidence.

| Check | Observed result |
|---|---|
| API/React production builds | Pass |
| Focused unit tests | 3 passed: passwords, recruitment, portfolio URLs |
| Original integration workflow | Pass |
| Expanded platform suite | 127 assertions passed |
| Independent browser sessions | Owner/contributor apply, approve, assignment, task progress, milestone/project completion passed using separate 127.0.0.1 and localhost cookie sessions in the same engine |
| Portfolio | Optional URL saved and shown to project owner on application |
| Moderation | Student report, administrator resolution, reporter decision visibility checked |
| Discovery | Combined filters and clear/reset checked |
| Keyboard/accessibility | Modal focus isolation/wrapping, Escape and focus restoration; 11 labeled profile controls; targeted contrast review |
| Responsive UI | Representative desktop/narrow layouts checked |
| Offline operation | Non-local Node sockets/DNS denied; workflow passed and external negative control failed; Windows network settings unchanged |
| Backup/restore | Separate PostgreSQL cluster: 16 table row counts/content hashes and resource-file hashes matched; production not overwritten |
| Warm local performance | 100 fixture projects plus existing data, 30 samples/endpoint, concurrency 1: listing p95 23.01 ms; detail p95 17.33 ms |
| Submission report | Editable Word and 23-page PDF exported through Word; all rendered pages reviewed |
| Presentation | 14 editable slides; native PowerPoint rendering reviewed; package integrity and geometry validators: zero findings |
| Design diagrams | 10 PlantUML sources rendered to PNG and included in report |
| Cleanup | Test fixtures removed by recorded IDs; 3 existing projects retained |

The expanded suite covers last-seat concurrency, terms snapshots, roles, protected resources, deadlines, recovery/session revocation, lifecycle, moderation, unlisted discovery exclusion and portfolio validation. See platform-run.txt for executed output.

The results support the local university demonstration. They are not a formal accessibility/security certification, multi-engine compatibility assessment or production load benchmark. The offline test used an enforced application network policy rather than physically disconnecting Wi-Fi. No institution-specific rubric or teacher approval was supplied.

## 23 November discovery extension

Build and baseline regressions passed after the additive migration: 127 existing platform assertions, original integration workflow and 3 original unit tests. New discovery checks add 79 API assertions and 3 listing-rule tests. Browser acceptance covers form persistence, local gallery, publish/unpublish stories, owner analytics, insights drill-through, sorting/collections and login continuation. Evidence: discovery.json and discovery-browser.json. Existing 3 projects preserved; no database reset.

The report/deck and their render-validation records above describe the 19 November snapshot; the latest source and feature requirements are documented in README, SRS and DESIGN.

Final extension checks: the three listing-rule tests and 79 discovery assertions also passed under dev:offline; frontend returned HTTP 200 and the external negative control was denied. The stopped backup/restore check matched all 18 current tables and local resource-file hashes in an isolated cluster. Windows Wi-Fi settings were not changed.

## Private chat and Founder acceptance

The 23 November update adds private text chats before/after contribution, project/profile conversations, Founder registration/profile labels, automatic creator promotion, inbox/search/Founder/unread filtering, read state, message history and blocking. `129` real-database chat/Founder assertions pass, including unauthorized/admin access denial, duplicate and simultaneous sends, read-cursor boundaries, pagination, blocks, suspension, rate/size validation and correspondence after removal/archive. Existing 127 platform and 79 discovery assertions, integration and unit tests also pass.

Two independent cookie sessions (127.0.0.1 and localhost in one browser engine) verified pre-application messaging, Founder reply with automatic refresh, read receipts, profile-to-direct-chat entry, separate project/profile threads, acceptance then continuing the original project chat, application chat button, bilateral block/unblock, Founder profile and inbox search/filtering. Messages persisted after a server restart under the offline guard. Desktop width 1440/document 1425 and narrow width 390/document 375 had no horizontal document overflow; the student's default width 794/document 778 was also inspected. Screenshot: evidence/private-chat-browser.jpg. Test accounts and messages were cleaned; 3 original projects remain.

The final chat suite also passed with non-local Node networking denied, and the negative external control was blocked. The new local schema has 21 tables including migration metadata; stopped physical backup/restore compared their contents and resource-file hashes in an isolated cluster. The restore sample included fixture conversations and messages. Original production data was not overwritten. Word/PDF/PPTX exports dated 19 November remain the earlier documentation snapshot; README/SRS/DESIGN and the updated source ZIP describe these extensions.

## 29 November interface redesign

Reference-inspired charcoal/lime theme, rounded glass panels, project/hero/card styling, themed forms and chat bubbles, mobile quick navigation and a full menu drawer are complete. Frontend production build and scoped browser checks passed at desktop, tablet and mobile sizes. Escape restores menu focus; login/profile controls and populated chat were reviewed. Visual fixtures were cleaned; 3 existing projects remain. Evidence: theme.json and theme-*.jpg. Existing backend behavior and schema were unchanged by this visual update.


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
