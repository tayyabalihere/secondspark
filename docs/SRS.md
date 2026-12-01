# SecondSpark â€” Software requirements

Revision: 19 November 2026. Scope: local university demonstration. This is an implementation-aligned source document, not a claim of teacher approval or production readiness.

## Purpose and problem

Students leave useful prototypes incomplete because of missing skills, unavailable teammates and time constraints. SecondSpark lets original owners publish unfinished work, recruit students and continue it through a controlled team workspace. The implementation runs on one PC with local persistence.

## Actors and permission matrix

A person has one account and a separate role in each project. Ownership is project-specific. Administrator is an account-level role.

| Action | Owner | Maintainer | Contributor | Viewer | Unrelated student | Administrator |
|---|---|---|---|---|---|---|
| Discover published listings | Yes | Yes | Yes | Yes | Yes | Yes |
| Edit project/lifecycle/terms | Yes | No | No | No | No | No |
| Approve applications/manage members | Yes | No | No | No | No | No |
| Create/edit work, assign tasks | Yes | Yes | No | No | No | No |
| Update assigned task status | Yes, any | Yes, any | Own assignments | No | No | No |
| Read tasks/discussion/resources | Yes | Yes | Yes | Yes | No | Oversight |
| Post discussion/upload resources | Yes | Yes | Yes | No | No | Only if a contributing member |
| Moderate projects/users/reports | No | No | No | No | No | Yes |

## Functional requirements and acceptance

| ID | Requirement | Acceptance condition |
|---|---|---|
| FR-01 | Register and authenticate local students | Valid account can log in; invalid password is rejected; session expires and logout revokes it. |
| FR-02 | Manage student profile | Owner of account can edit name, university, bio, skills and an optional validated external portfolio URL. |
| FR-03 | Publish and manage incomplete projects | Owner can create draft/published/active project and edit fields with validation. |
| FR-04 | Search/filter projects | Text, category, technology, required skills and difficulty independently reduce results. |
| FR-05 | Display project detail | Listing shows idea, progress, work lists, required skills, team capacity and contribution conditions. |
| FR-06 | Send/withdraw collaboration request | Nonmember can apply only when recruitment is open and capacity exists; terms require acceptance. |
| FR-07 | Owner reviews requests | Nonowner is denied; accepted pending request creates exactly one membership. |
| FR-08 | Manage teams | Owner assigns predefined member roles; original owner cannot be reassigned/removed. |
| FR-09 | Assign tasks | Owner/maintainer can assign only nonviewer team members and link project-local milestones. |
| FR-10 | Update task progress | Owner/maintainer or assigned contributor can update status; unrelated users and viewers cannot. |
| FR-11 | Track milestones and completion | Milestone requires its tasks complete; project requires all tasks and milestones complete. |
| FR-12 | Notify relevant students | Application/assignment/update notices appear; reminders deduplicate; users mark their own notices read. |
| FR-13 | Report a project | Logged-in student gives a reason; their open duplicate report is rejected. |
| FR-14 | Moderate platform | Only administrator suspends accounts, hides content, resolves reports, manages categories/settings. |
| FR-15 | Maintain ownership and permissions | Team membership does not change owner; removal revokes team access; terms snapshot/version/time persist. |
| FR-16 | Save favorites and match skills | Saved IDs persist; skill score = exact matched required skills / required skill count, falling back to technologies. |
| FR-17 | Recover offline account | Correct pre-generated recovery key changes password once and revokes sessions; invalid/reused key fails. |
| FR-18 | Collaborate on local resources | Members discuss and upload allowed files up to 2 MB; unrelated users cannot download. |
| FR-19 | Show contributor portfolio | Public project roles and completed assigned-task counts display; private/draft/archived projects are excluded. |

## Business rules

1. Team capacity includes the owner. Simultaneous approvals cannot overfill the team; a conflicting transaction asks the user to refresh/retry.
2. Recruiting is independent of project work status. Only Published/Active may recruit; completion, cancellation, hold and archive close recruitment.
3. Allowed lifecycle transitions are specified in the state diagram. Archived work restores to On hold, not directly to Active.
4. A draft/archive is excluded from discovery but remains accessible to members and administrator.
5. Public/private controls portfolio inclusion for listed projects. Unlisted projects are excluded from discovery/matches/portfolios and support share-by-link applications. Resources require membership.
6. Terms change only before collaborators join. Changing terms withdraws pending applications; accepted applications retain their snapshot.
7. Removed members' tasks become unassigned. Demoting to viewer also unassigns work. A removed member may reapply when recruitment reopens.
8. A rejected application cannot be resubmitted through the current UI/API. Withdrawn/removed applications may be resubmitted.
9. Suspending/deactivating revokes sessions; administrative reactivation is required. Administrators cannot suspend another admin through this interface.
10. Completed projects keep their records; normal moderation and archive actions do not delete projects.

## Nonfunctional requirements

| ID | Requirement | Verification/limit |
|---|---|---|
| NFR-01 | Password/session protection | Salted scrypt password hashes, hashed random session/recovery tokens, HTTP-only same-site cookies; inspect records and invalid-session tests. |
| NFR-02 | Referential consistency | Prisma migrations and PostgreSQL constraints; transaction tests for approvals and milestones. |
| NFR-03 | Offline operation | No external assets/services during normal use; manually rehearse with internet disconnected. |
| NFR-04 | Usability/accessibility | Responsive layouts, labeled forms, readable controls; browser/keyboard acceptance remains partly manual. |
| NFR-05 | Persistence/recovery | Restart retains data; physical backup only while stopped; restore rehearsal remains a manual requirement. |
| NFR-06 | Responsiveness target | Proposed target: common demo actions under 2 seconds on the viva PC with 100 projects; no benchmark claim until measured. |
| NFR-07 | Maintainability | API/auth/data/input/reminder modules and frontend account/detail/admin modules are separated. |
| NFR-08 | Local isolation | Services bind loopback; no public hosting or LAN exposure in this configuration. |

## Constraints, assumptions and exclusions

Node and packages are installed before the viva. One local database/app instance runs per PC. Deadline jobs run while the app is open and catch up on restart; this is not an always-on mail service. No paid employment, software execution, code hosting, automatic IP transfer or legal ownership adjudication. Unlisted sharing is supported. Invitation-only secret projects and arbitrary custom permission builders are outside the implemented scope. Real university email verification is not implemented.

## Elicitation record

Requirements came from the user-provided SecondSpark concept and subsequent instructions: React frontend, recommended NestJS backend, PostgreSQL on the user's own PC, no paid hosting. No interviews, surveys or formal market study were conducted. Public FoundersDB previews were reviewed as feature inspiration; its paid dashboard was not inspected.

## Discovery extension — 23 November 2026

| ID | Requirement | Acceptance condition |
|---|---|---|
| FR-20 | Explain abandonment and revival | Owner saves pause reason, blockers and revival goal; optional for existing projects. |
| FR-21 | Showcase project work | Owner manages up to six local images with captions; HTTP(S) repository/demo/video links reject executable schemes and embedded credentials. Image requests enforce current project visibility. |
| FR-22 | Publish revival case studies | Only owners of completed public projects publish sufficiently detailed stories; drafts remain private and unpublish/moderation/visibility/archive remove public exposure. |
| FR-23 | Sort and discover opportunities | Recruitment includes status, open flag and actual capacity; completed collection and added/updated/open-place sorting combine with existing filters. |
| FR-24 | Show owner analytics | Only original owner reads distinct viewer counts, current favorites and request statuses; repeated visitor IDs deduplicate; owner/admin visits excluded. |
| FR-25 | Recommend related projects | Shared skills/technologies and category rank up to four accessible listed candidates; draft, archived, unlisted and hidden records are excluded. |
| FR-26 | Explore community opportunities | Aggregate actual visible projects by category/technology with recruitment counts and filter drill-through; no invented metrics. |

The new local tables are ProjectImage and ProjectView. Screenshot bytes share the existing uploads backup directory. Public introduction and Getting started guidance reuse the existing authentication/profile/project flows. External demo links may require internet to visit; saving/displaying links and local images does not.

## Private communication and Founder account requirements

| ID | Requirement | Acceptance condition |
|---|---|---|
| FR-27 | Contact before/after contribution | Signed-in users open private chats from an accessible project or contributor profile; applying or joining is not required. Project threads include the original owner. |
| FR-28 | Conversation inbox | Chats lists the user's conversations with peer, project context, previews, unread counts, search and Founder/unread filters. Reopening the same pair/context does not duplicate a thread. |
| FR-29 | Persistent message history | Participant-only paginated history, automatic local refresh, Sent/Read state and monotonic read cursors; restart preserves records. |
| FR-30 | Control private communication | Mutual-direction blocking per account, suspended-user checks, 4000-character limit, 30 sends/minute, retry deduplication and simultaneous-send handling. No administrator bypass for reading other people's messages. |
| FR-31 | Startup Founder account type | Registration/profile allow STUDENT/FOUNDER only; creators become Founders and remain original owners. Existing owners migrate in place; Founder type does not grant admin or unrelated-project permissions. |

Global account roles (Student, Startup Founder, Administrator) are distinct from per-project team roles (Owner, Maintainer, Contributor, Viewer). Existing private correspondence does not grant continued access to a removed member's old team resources. The local chat service must be running for new messages to be delivered/refreshed.
