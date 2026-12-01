# SecondSpark — academic report source

## Introduction and objectives

SecondSpark connects university students with incomplete software projects. Original owners retain control over membership, project settings and contribution terms while contributors help finish tracked work. Objectives include project discovery, team formation, transparent work tracking and preservation of useful prototypes.

## Existing and proposed approach

The problem description proposes that students currently rely on informal contacts and abandoned repositories. This has not been validated by interviews or comparative research. The proposed implementation centralizes listings, applications, team permissions, tasks, milestones and moderation. Do not present the absence of competing platforms as a verified fact.

## Feasibility

| Dimension | Assessment |
|---|---|
| Technical | A local React/NestJS/PostgreSQL installation and demo workflow have been built; one PC runs all components. |
| Economic | No paid hosting, database subscription or external runtime API is required. Existing PC, electricity and development effort remain costs. |
| Operational | Students have project-based roles; an administrator handles complaints and access. Real adoption has not been surveyed. |
| Schedule | Core and extended features are implemented; acceptance checks and final submission exports are recorded in VALIDATION.md. |
| Ownership/privacy | Conditions and acceptance are recorded; no legal IP verification or automatic ownership transfer is claimed. |

## Architecture and requirements

See SRS.md for functional rules and permissions. See DESIGN.md and diagrams/ for architecture, database and UML sources. The Prisma schema and checked-in migrations are the implementation source of truth for exact field definitions.

## Work breakdown and delivery

| Work package | Deliverable | Current status |
|---|---|---|
| Requirements | Scope, actors, FRs, rules | Included in final report; no institution-specific rubric supplied |
| Local environment | Portable PostgreSQL, API, frontend | Implemented |
| Core collaboration | Projects, applications, membership, tasks | Implemented and API tested |
| Extended collaboration | Milestones, roles, terms, files, discussion, favorites/matching | Implemented and API tested |
| Moderation and accounts | Admin, reports, categories/settings, offline recovery | Implemented and API tested |
| Quality | Build, automated suites, browser and offline acceptance | Build, 3 unit tests, integration and 127 platform assertions pass; scoped browser/offline/restore/performance checks recorded |
| Submission | Word/PDF report, rendered UML, presentation | 23-page Word/PDF report, 10 rendered diagrams and 14-slide PPTX exported and reviewed |

Final exports are in output/submission. The editable report cover can be personalized with student and university details. No invented interviews, approvals or institution-specific assessment claims are included.

## Risk register

| Risk | Mitigation |
|---|---|
| PC shutdown or damaged data | Graceful stop; back up database and uploads; rehearse restore before viva |
| Internet unavailable | Install dependencies before viva; use local bundled assets and offline accounts |
| Missing collaborators or disputes | Required skills, recorded contribution conditions, reports and owner-controlled roles |
| Unauthorized project access | Server-side membership/role checks; test removal, suspension and unrelated-user denials |
| Team capacity race | Serializable approval transaction; last-seat concurrency test |
| Lost password and recovery key | User saves generated key; no false promise of email recovery; define admin process if required |
| Scope exceeds coursework | Keep code hosting/payments/AI code analysis excluded; disclose simplified matching and visibility semantics |
| Documentation differs from code | Update SRS/traceability with final behavior and rerun relevant checks after changes |

## Conclusion and future enhancements

The local application demonstrates the principal revival workflow plus moderation and extended teamwork features. Potential future work includes a verified institutional identity service, richer matching, invitation-only confidential project access, custom permission definitions, deployment hardening and broader automated browser/performance testing. These are future capabilities, not implemented claims.

## Appendices and submission notes

The original concept text is the requirement source. README contains setup and credentials for dummy demo accounts. Screenshots in the workspace show representative UI states; they do not substitute for executed test evidence. Ten UML/ERD/DFD sources are rendered in output/diagrams and included in the final report. Editable Word, PDF and PPTX exports are in output/submission.
