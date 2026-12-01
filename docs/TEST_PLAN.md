# SecondSpark â€” validation and traceability

## Automated checks

Run `npm run build` and `npm run test`. With the local application running, run `npm run test:integration` and `npm run test:platform`.

The basic suite verifies the original end-to-end API workflow. The expanded suite's output reports its current assertion count. Tests create unique fixture users/projects and clean only their own IDs/files. The registration setting is restored in `finally`.

| Requirements | Automated coverage |
|---|---|
| FR-01â€“02 | Registration, invalid login, session revocation, profile update |
| FR-03, FR-05 | Draft visibility, publish/hold/resume/archive/restore, capacity validation |
| FR-06â€“08, FR-15 | Terms acceptance/snapshot, role restrictions, owner protection, removal, last-seat race |
| FR-09â€“11 | Assignment restrictions, viewer/maintainer behavior, milestone/task dependencies, completion |
| FR-12 | Deadline deduplication and mark-read ownership scope |
| FR-13â€“14 | Reports, moderation, suspension/reactivation, categories, registration setting |
| FR-16â€“19 | Skill overlap, favorites, recovery key reuse rejection, protected uploads/downloads, portfolio privacy |
| FR-04 | Filters require browser acceptance in addition to basic search implementation checks |

## Executed acceptance

Results below refer to the recorded local rehearsal. Evidence is in docs/evidence; scoped checks do not imply formal certification.

| Case | Steps | Expected result | Status |
|---|---|---|---|
| UI-01 | Log in as owner, open profile | Editable profile and offline recovery controls render | Browser checked |
| UI-02 | Log in as admin, open Admin and Settings | Counts, reports, registration and categories render | Browser checked |
| UI-03 | Combine text/category/skill/technology/difficulty filters, clear them | Results match every selected filter; reset restores collection | Pass: combined filters and reset checked |
| UI-04 | Create draft through form, publish, edit work lists | Correct values persist in workspace/detail | Browser draft/work flow checked; lifecycle and work-list transitions covered by API suite |
| UI-05 | Independent owner/contributor sessions for apply/approve/task/milestone | UI reflects committed state after refresh | Pass: 127.0.0.1 and localhost cookie sessions in the same browser engine; project completion and admin resolution also checked |
| UI-06 | Keyboard navigate forms/modals, Escape to close | Labeled controls and modal focus management | Targeted pass: Tab wrapping, Escape, focus restoration, 11 labeled profile controls and secondary-text contrast; not a formal accessibility audit |
| UI-07 | Check narrow and desktop layout | No horizontal page overflow; controls usable | Representative layouts checked |
| OFF-01 | Deny non-local Node sockets/DNS and run workflow; audit runtime assets | Local workflow succeeds; external negative control fails | Pass under enforced network guard; Windows Wi-Fi settings unchanged |
| DATA-01 | Stop, back up DB/uploads, restore to isolated copy | Existing records/resources remain accessible | Pass: 16 table hashes/counts and restored resource-file hashes match; production not overwritten |
| PERF-01 | Add 100 temporary projects to local data; time 30 warm requests per endpoint | Target under 2 seconds for listing/detail | Pass: listing p95 23.01 ms; detail p95 17.33 ms; concurrency 1; fixtures cleaned |

## Risks and exit criteria

These checks support the local university demonstration, not production certification. The final Word/PDF and presentation were rendered and reviewed. No institution-specific rubric was supplied or approval invented. Known scope limits are listed in README and SRS. Do not reset the user's actual database to rerun tests.

## Discovery extension acceptance — 23 November 2026

`npm.cmd run test:discovery`: three listing-rule tests plus 79 real-database assertions pass. Coverage includes different creation/update ordering, full/closed/on-hold recruitment, available-seat sorting, URL rejection, ownership, related-project exclusions, aggregate counts, visitor deduplication, analytics privacy, screenshot bytes/signatures/limits/access/removal and story drafts/publication/unpublication/moderation/visibility.

Browser rehearsal used an isolated owner/project and verified the expanded edit form, saved reason/blockers/goal/links, local screenshot file chooser/upload/render, completed-project story publication and collection display, unpublication, analytics rendering, collection/sort controls, insights-to-discovery navigation and selected-project continuation after login. Desktop (1440) and narrow (390) viewport checks showed no horizontal document overflow; the uploaded image rendered without a broken-image indicator. Fixtures and their image were removed; 3 original projects remain. Screenshots in evidence show temporary rehearsal states, not retained sample stories.

Final extension checks: the three listing-rule tests and 79 discovery assertions also passed under dev:offline; frontend returned HTTP 200 and the external negative control was denied. The stopped backup/restore check matched all 18 current tables and local resource-file hashes in an isolated cluster. Windows Wi-Fi settings were not changed.

## Private chat and Founder acceptance

The 23 November update adds private text chats before/after contribution, project/profile conversations, Founder registration/profile labels, automatic creator promotion, inbox/search/Founder/unread filtering, read state, message history and blocking. `129` real-database chat/Founder assertions pass, including unauthorized/admin access denial, duplicate and simultaneous sends, read-cursor boundaries, pagination, blocks, suspension, rate/size validation and correspondence after removal/archive. Existing 127 platform and 79 discovery assertions, integration and unit tests also pass.

Two independent cookie sessions (127.0.0.1 and localhost in one browser engine) verified pre-application messaging, Founder reply with automatic refresh, read receipts, profile-to-direct-chat entry, separate project/profile threads, acceptance then continuing the original project chat, application chat button, bilateral block/unblock, Founder profile and inbox search/filtering. Messages persisted after a server restart under the offline guard. Desktop width 1440/document 1425 and narrow width 390/document 375 had no horizontal document overflow; the student's default width 794/document 778 was also inspected. Screenshot: evidence/private-chat-browser.jpg. Test accounts and messages were cleaned; 3 original projects remain.

The final chat suite also passed with non-local Node networking denied, and the negative external control was blocked. The new local schema has 21 tables including migration metadata; stopped physical backup/restore compared their contents and resource-file hashes in an isolated cluster. The restore sample included fixture conversations and messages. Original production data was not overwritten. Word/PDF/PPTX exports dated 19 November remain the earlier documentation snapshot; README/SRS/DESIGN and the updated source ZIP describe these extensions.
