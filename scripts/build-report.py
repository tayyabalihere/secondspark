"""Build the editable university report from project sources and measured evidence."""
from pathlib import Path
import json,re
from docx import Document
from docx.shared import Inches,Pt,RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION_START,WD_ORIENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output'/'submission';OUT.mkdir(parents=True,exist_ok=True)
doc=Document()
sec=doc.sections[0]
sec.page_width=Inches(8.27);sec.page_height=Inches(11.69)
sec.top_margin=sec.bottom_margin=Inches(.8)
sec.left_margin=sec.right_margin=Inches(.85)
for name in ['Normal','Body Text','List Bullet','List Number']:
    style=doc.styles[name];style.font.name='Times New Roman';style.font.size=Pt(11)
    style.paragraph_format.space_after=Pt(7)
    style.paragraph_format.line_spacing=1.12
for name,size in [('Title',30),('Subtitle',15),('Heading 1',18),('Heading 2',14),('Heading 3',12)]:
    style=doc.styles[name];style.font.name='Calibri';style.font.size=Pt(size);style.font.color.rgb=RGBColor(0,0,0)
    style.paragraph_format.space_before=Pt(14);style.paragraph_format.space_after=Pt(8)
    style.paragraph_format.keep_with_next=True
doc.core_properties.title='SecondSpark Project Report'
doc.core_properties.subject='Software Construction and Development university project'
doc.core_properties.author='SecondSpark project team'

def p(text='',style=None):return doc.add_paragraph(text,style)
def h(text,level=1):return doc.add_heading(re.sub(r'[^A-Za-z0-9 ]',' ',text).strip(),level)
def bullet(text):return p(text,'List Bullet')
def table(headers,rows,widths=None):
    t=doc.add_table(rows=1,cols=len(headers));t.autofit=False
    widths=widths or ([.8,1.8,3.95] if len(headers)==3 else [2.0,4.55] if len(headers)==2 else [1.1,1.7,2.25,1.5])
    for cell,width in zip(t.rows[0].cells,widths):cell.width=Inches(width)
    for i,text in enumerate(headers):t.rows[0].cells[i].text=str(text)
    repeat=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(repeat)
    for values in rows:
        cells=t.add_row().cells
        for i,value in enumerate(values):cells[i].text=str(value);cells[i].width=Inches(widths[i])
    for ri,row in enumerate(t.rows):
        cannot_split=OxmlElement('w:cantSplit');row._tr.get_or_add_trPr().append(cannot_split)
        for cell in row.cells:
            cell.vertical_alignment=1
            props=cell._tc.get_or_add_tcPr()
            margins=OxmlElement('w:tcMar')
            for side in ['top','left','bottom','right']:
                item=OxmlElement('w:'+side);item.set(qn('w:w'),'95');item.set(qn('w:type'),'dxa');margins.append(item)
            props.append(margins)
            borders=OxmlElement('w:tcBorders')
            for side in ['top','left','bottom','right']:
                border=OxmlElement('w:'+side);border.set(qn('w:val'),'single');border.set(qn('w:sz'),'4');border.set(qn('w:color'),'D9D9D9');borders.append(border)
            props.append(borders)
            shading=OxmlElement('w:shd');shading.set(qn('w:fill'),'293E4A' if ri==0 else ('F3F5F7' if ri%2==0 else 'FFFFFF'));props.append(shading)
            for para in cell.paragraphs:
                para.paragraph_format.space_after=Pt(3);para.paragraph_format.line_spacing=1.05
                for run in para.runs:
                    run.font.name='Calibri';run.font.size=Pt(9.5);run.font.bold=ri==0
                    run.font.color.rgb=RGBColor(255,255,255) if ri==0 else RGBColor(0,0,0)
    p()
    return t
def image(path,maxw=6.5,maxh=8.1):
    path=Path(path)
    with Image.open(path) as im:w,hh=im.size
    width=min(maxw,maxh*w/hh)
    para=p();para.alignment=WD_ALIGN_PARAGRAPH.CENTER
    run=para.add_run();run.add_picture(str(path),width=Inches(width))
    # Alt text remains editable in Word.
    pic=run._r.xpath('.//wp:docPr')
    if pic:pic[0].set('descr',path.stem.replace('-',' '))
def section_page(title,landscape=False):
    section=doc.add_section(WD_SECTION_START.NEW_PAGE)
    section.orientation=WD_ORIENT.LANDSCAPE if landscape else WD_ORIENT.PORTRAIT
    section.page_width=Inches(11.69 if landscape else 8.27);section.page_height=Inches(8.27 if landscape else 11.69)
    section.top_margin=section.bottom_margin=Inches(.65)
    section.left_margin=section.right_margin=Inches(.7 if landscape else .85)
    h(title)
    return section
def md_table(path,marker):
    text=(ROOT/path).read_text(encoding='utf-8-sig')
    lines=text.splitlines();start=next(i for i,s in enumerate(lines) if s.startswith(marker))
    rows=[]
    for line in lines[start+2:]:
        if not line.startswith('|'):break
        rows.append([re.sub(r'`|\*\*','',s.strip()) for s in line.strip('|').split('|')])
    return rows

# Title and abstract
p('SecondSpark Project Report','Title')
p('Student project revival and collaboration platform','Subtitle')
p('Software Construction and Development')
p('Local university demonstration edition')
p('19 November 2026')
h('Abstract',2)
p('SecondSpark helps students continue unfinished software projects by connecting original owners with contributors. Owners publish an idea, record existing and remaining work, review collaboration requests and form a controlled team. Members use tasks, milestones, discussion and local resources to continue the project. An administrator reviews complaints and controls account access and inappropriate content.')
p('The implementation uses a React and TypeScript frontend, a NestJS API, Prisma and a portable PostgreSQL database on one Windows PC. It requires no paid hosting or cloud database. The project includes profile and external portfolio links, contribution-condition acceptance, predefined team permissions, discovery filters, matching, notifications and moderation. This report describes the implemented scope, its design and the evidence collected during validation.')
p('Normal operation is local. Recovery uses a saved recovery key, matching uses exact skill overlap, and reminder checks run while the application is open. These choices support a reproducible university demonstration.')
doc.add_page_break()
contents=p('Contents');contents.paragraph_format.keep_with_next=True
contents.runs[0].font.name='Calibri';contents.runs[0].font.size=Pt(18);contents.runs[0].bold=True
field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'TOC \\o "1-1" \\h \\z \\u');p()._p.append(field)
p('The report covers the project proposal, feasibility, requirements, use cases, architecture, database design, diagrams, interface, tests, planning and operation.')
doc.add_page_break()
h('1 Introduction')
p('Students often develop useful prototypes that remain incomplete after a team changes, skills are missing or academic priorities shift. A project revival platform gives the original creator a way to describe the unfinished work and recruit collaborators. SecondSpark focuses on that handover and continuation process rather than executing or hosting source code.')
h('2 Problem and objectives')
p('The problem addressed is the loss of partially completed student work and the difficulty of finding suitable collaborators. The proposed workflow makes project requirements, ownership expectations and work status visible before a student applies.')
for item in ['Publish incomplete projects with their current progress and remaining work.','Help students discover opportunities using skills, technologies and difficulty.','Let original owners approve contributors and preserve project ownership.','Track assigned tasks and milestones with role-based access.','Provide reporting, moderation and local persistence for a reliable demonstration.']:bullet(item)
h('3 Existing and proposed system')
p('The requirement concept describes informal handovers through personal contacts and repositories. SecondSpark adds structured listings, applications, membership and work tracking. No survey or competitor study was conducted for this submission, so the project does not claim that similar products do not exist.')
p('The core scenario is an owner publishing a partially built project, a contributor applying after reviewing its terms, the owner approving membership, and the team completing assigned work. Accounts may own one project and contribute to another.')
h('4 Scope and feasibility')
table(['Dimension','Assessment'],[
['Technical','The application runs locally using Node.js, React, NestJS, Prisma and PostgreSQL. Browser and API checks verify the implemented workflow.'],
['Economic','No paid hosting, database subscription or external runtime API is required. The existing PC, electricity and development effort remain costs.'],
['Operational','Students use project-specific permissions. An administrator reviews reports and manages access. Institutional adoption has not been surveyed.'],
['Schedule','Implementation and validation occurred across 18 and 19 November 2026. The delivery sequence below records calendar presence rather than time spent.'],
['Ownership and privacy','The system records conditions and acceptance, protects team resources, and supports unlisted sharing. It does not adjudicate legal ownership.']])
p('Payments, code execution, automatic bug fixing, code hosting and public deployment are outside the local demonstration scope. University email verification is not configured. The platform stores an optional external portfolio URL but does not fetch or verify that website.')
h('5 Requirement gathering')
p('Requirements came from the supplied SecondSpark concept and subsequent project instructions. Those instructions selected React, accepted NestJS and PostgreSQL, required a local database on the user\'s PC, and added an external portfolio field during account creation. The source concept supplies the eight module groups and the original functional requirements.')
p('No interview responses, questionnaire results, teacher approvals or adoption statistics are invented. The requirement baseline used here is the supplied concept and the observed implementation.')
h('6 Software requirements')
h('Functional requirements',2)
table(['ID','Capability','Acceptance condition'],md_table('docs/SRS.md','| ID | Requirement |'),[.65,1.75,4.15])
h('User roles and permissions',2)
table(['Role','Permissions'],[
['Owner','Edits project settings and lifecycle, reviews requests, manages roles and members, and manages all work.'],
['Maintainer','Creates and edits tasks and milestones and manages work without changing ownership or team membership.'],
['Contributor','Reads team resources, contributes discussion/uploads, and updates their assigned task status.'],
['Viewer','Reads team work and resources without changing tasks or posting resources.'],
['Administrator','Reviews reported or hidden content, moderates accounts/projects, resolves reports and manages categories/registration.']])
h('Nonfunctional requirements',2)
table(['ID','Requirement','Verification'],md_table('docs/SRS.md','| ID | Requirement | Verification/limit |'),[.75,1.65,4.15])
h('Business rules',2)
for item in ['Team capacity includes the owner. Approval rechecks the last available place inside a serializable database transaction.','Only a project owner approves applications or manages members. A maintainer cannot change the original owner.','Only Published and Active projects may recruit. Drafts and archives stay outside discovery.','Unlisted projects are excluded from discovery, matching and portfolios. Logged-in users with their link may request membership; resources still require team access.','Terms are locked after collaborators join. Before that, changing terms withdraws pending requests so applicants can review the new version.','An application stores the condition text, version and acceptance time. Joining does not automatically transfer ownership.','Removing or demoting a member to viewer unassigns their tasks. Removed members lose team-resource access.','A milestone requires its linked tasks to be complete. A project requires all tasks and milestones complete. Completion moves declared remaining work into completed work.','Account suspension, deactivation and password recovery revoke sessions. Recovery keys are single use.','The app preserves existing data during setup and normal moderation. Backups include database files and uploaded resources.']:bullet(item)
h('7 Use case descriptions')
cases=[
('UC 01 Registration and profile','A new student enters a name, email, password, university, skills and optional portfolio URL. The server validates the fields and stores a password hash. Login creates an expiring session. The student can edit profile data later. Invalid or executable URL schemes are rejected.'),
('UC 03 Publish an incomplete project','A logged-in owner enters the idea, technologies, skills, completed/remaining work, capacity, visibility and contribution conditions. The owner saves a draft, publishes for recruitment or starts active work. Inactive categories and invalid values are rejected.'),
('UC 06 Send collaboration request','The logged-in student opens a recruiting project, reviews the requirements and current contribution conditions, writes a message and accepts supplied conditions. The server checks membership, project status, capacity and duplicate requests. A valid request becomes Pending and notifies the owner. Full/closed projects and missing acceptance fail validation.'),
('UC 07 Review an application','The project owner reviews the student profile, external portfolio link, message and acceptance record. Acceptance rechecks the active account, current conditions and capacity inside a transaction, creates membership and sends a notification. Another student cannot approve the request. Concurrent approvals for one place cannot overfill the team.'),
('UC 09 Manage and complete work','The owner or maintainer creates a milestone and assigns a project-local task to a contributing member. The assignee updates status. The owner completes the milestone after all linked tasks finish, then completes the project when all tracked work is complete. Viewers and unrelated students cannot change work.'),
('UC 14 Report and moderate','A student submits a project complaint. The administrator reviews it, records a resolution and can hide/restore content or suspend/reactivate a nonadmin account. The reporter sees the decision. Hiding preserves original records.'),
('UC 17 Recover an offline account','A student generates a recovery key while authenticated with their current password and saves the key privately. If the password is lost, a valid unused key resets it and revokes sessions. An invalid or reused key fails. There is no email-delivery claim.')]
for title,text in cases:h(title,2);p(text)
h('8 Architecture and construction')
p('The browser renders React components and sends same-origin API requests to the Vite development server on port 5173. Vite proxies /api to NestJS on 3000. The API applies authentication, role checks, input validation and database transactions through Prisma. Portable PostgreSQL listens on loopback port 5433. Uploaded files remain in a protected local directory and are served only by an authorized download endpoint.')
p('Backend modules separate API routes, community/moderation routes, access checks, input schemas, database selection and reminder processing. Frontend modules separate account forms, project detail, administrator screens and shared types/API calls. The startup command waits for the API before serving the frontend.')
h('9 Database design')
p('Membership records represent a project\'s team, avoiding a redundant one-to-one Team table. User skills and project technologies are string arrays. The original owner is a foreign key on Project and is distinct from per-project member roles. Unique constraints prevent duplicate membership and application pairs.')
table(['Entity','Keys and important fields','Purpose'],[
['User','id; unique email; password/recovery hashes; portfolioUrl; role','Local accounts, skills and profile.'],['Session','hashed token id; userId; expiresAt','Expiring browser session.'],['Project','id; ownerId; status; capacity; visibility; agreementVersion','Published idea and ownership settings.'],['CollaborationRequest','id; unique project/user; agreement snapshot and time','Application and owner decision.'],['Membership','id; unique project/user; role','Approved team membership.'],['Task','id; projectId; nullable assignee/milestone; dueAt','Assigned tracked work.'],['Milestone','id; projectId; status; dueAt','Project delivery grouping.'],['Favorite','userId plus projectId composite key','Saved project.'],['Notification','id; userId; unique nullable dedupeKey; readAt','Activity and reminder messages.'],['ProjectReport','id; userId; projectId; status; resolution','Complaint and administrator response.'],['Attachment','id; projectId; storedName; size','Protected local resource metadata.'],['Comment and Activity','ids; projectId; userId; time','Discussion and participation history.'],['Category and Setting','category name or setting key','Active categories and registration policy.']],[1.2,2.5,2.85])
p('The Prisma schema and three checked-in migrations define exact data types, defaults, keys and cascading behavior. Normal setup uses migration deployment and never resets the saved database.')
h('10 Design diagrams')
p('The following figures render the editable PlantUML sources in docs/diagrams. The class and ER diagrams show principal collaboration entities; the dictionary above includes supporting entities. The DFD views describe information movement, while component and deployment diagrams describe implementation structure.')
diagrams=[('Use cases','use-cases'),('Class model','class'),('Application activity','activity'),('Approval sequence','sequence'),('Project state transitions','state'),('Component architecture','component'),('Local deployment','deployment'),('Core entity relationships','erd'),('DFD context','dfd-context'),('DFD level 1','dfd-level1')]
for title,name in diagrams:
    path=ROOT/'output'/'diagrams'/f'{name}.png'
    with Image.open(path) as im:w,hh=im.size
    land=w/hh>1.3
    section_page(title,land)
    image(path,9.9 if land else 6.55,5.6 if land else 8.1)
    p(f'{title}. Source: editable project diagram in docs/diagrams/{name}.puml.')
section_page('11 User interface')
p('The interface uses a sidebar workspace, searchable project cards, responsive filters and a project workspace divided into overview, work, resources, discussion, activity and applications. Account forms include an optional external portfolio link. Modals isolate background focus, wrap Tab navigation, close with Escape and restore the previous focus.')
p('The owner and contributor rehearsal used independent cookie sessions on 127.0.0.1 and localhost. These are two browser sessions in the same engine rather than a claim of testing multiple browser engines. Temporary accounts and their project were removed after acceptance.')
image(ROOT/'admin-preview.jpg',6.5,7.4)
p('Administrator workspace with account/project counts, report review and registration/category settings.')
section_page('Interface acceptance evidence')
image(ROOT/'docs'/'evidence'/'owner-application.jpg',6.5,7.3)
p('A controlled rehearsal shows the owner reviewing an accepted applicant and their external portfolio link. The sample accounts and project are temporary test data.')
section_page('12 Testing and results')
performance=json.loads((ROOT/'docs/evidence/performance.json').read_text())
restore=json.loads((ROOT/'docs/evidence/restore.json').read_text())
platform=(ROOT/'docs/evidence/platform-run.txt').read_text(encoding='utf-8-sig',errors='replace')
count=re.search(r'PASS: (\d+) platform assertions',platform)
p('Validation combines TypeScript builds, focused unit tests, the original integration flow, an expanded real-database suite, browser acceptance and an isolated backup restore. Every automated fixture is cleaned by its own recorded IDs. The production database is not reset.')
table(['Check','Observed result'],[
['Build and unit checks','API/frontend production builds pass. Three unit tests cover passwords, recruitment and URL validation.'],
['Expanded API suite',f'{count.group(1) if count else "Recorded"} assertions passed. See docs/evidence/platform-run.txt for the executable result.'],
['Independent browser sessions','Apply, accept, membership, assigned task progress, milestone/project completion and report resolution verified.'],
['Portfolio and discovery','Portfolio save/owner visibility and combined search/category/technology/skill/difficulty filters checked.'],
['Keyboard and labels','Focus isolation, Tab wrap, Escape and focus restoration checked. Profile audit found 11 labeled controls and no external runtime assets in DOM.'],
['Backup restore',f'{len(restore["tables"])} table counts and SHA-256 content hashes matched after restoring into a separate PostgreSQL instance. Production data was not overwritten.'],
['Measured performance',f'100 fixture projects plus existing data. Listing p95 {performance["listing"]["p95Ms"]} ms; detail p95 {performance["detail"]["p95Ms"]} ms. Thirty warm samples per endpoint, concurrency one.'],
['Offline operation','A Node network guard denies non-local sockets/DNS while permitting loopback. The application workflow and negative network control are tested under that policy. Windows Wi-Fi settings are not changed.']])
p('The performance figures describe warm local development-server responses on this PC. They are not a production load benchmark. The accessibility checks are targeted keyboard, label, layout and contrast review, not a formal certification. Real email delivery, institutional verification and cloud deployment remain explicit scope exclusions.')
h('Requirement traceability',2)
table(['Requirements','Evidence'],[
['FR 01 and FR 02','Authentication, profile and portfolio persistence; invalid URL rejection; session and recovery tests.'],['FR 03 to FR 05','Project lifecycle, draft/archive visibility, browser publication and discovery combinations.'],['FR 06 to FR 08 and FR 15','Terms snapshots, owner-only approval, role changes/removal and simultaneous last-seat approvals.'],['FR 09 to FR 12','Task/milestone dependencies, deadlines, assignments, notifications and deduplication.'],['FR 13 and FR 14','Student reporting, administrator resolution, moderation, suspension and configuration.'],['FR 16 to FR 19','Matching, favorites, recovery, protected resources and public portfolio exclusions.']])
h('13 Project planning and risk management')
p('The delivery record below uses calendar days observed in the project history. A marked day indicates work occurred, not an estimate of hours or a claim of a longer academic schedule.')
t=table(['Work package','18 Nov 2026','19 Nov 2026'],[['Core environment and workflow','Recorded',''],['Extended collaboration and moderation','','Recorded'],['Portfolio field and final acceptance','','Recorded'],['Documentation and submission export','','Recorded']],[3.25,1.65,1.65])
for row in t.rows[1:]:
    for cell in row.cells[1:]:
        if cell.text:
            shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'D9E6D6');cell._tc.get_or_add_tcPr().append(shade)
h('Risk register',2)
table(['Risk','Mitigation'],[['PC shutdown or damaged data','Graceful stop; back up database and uploads; restore to an isolated cluster before the viva.'],['Unavailable internet','Install dependencies before the viva; serve bundled assets and use local accounts/recovery.'],['Unauthorized access','Server-side membership and role checks; test removal, suspension and unrelated-user denials.'],['Overfilled team','Serializable request approval with a last-seat race test.'],['Ownership disagreement','Owner-controlled roles, recorded conditions and acceptance, and administrator reporting.'],['Lost password and recovery key','User retains the generated key privately; suspended/deactivated accounts require admin help. No false email recovery promise.'],['Scope or documentation drift','Keep requirements, source, tests and submission together; label explicit scope exclusions.']])
h('14 Operation and viva guide')
p('Run npm.cmd run dev from the project folder and open http://127.0.0.1:5173/. PostgreSQL, API and frontend start locally. Use npm.cmd run stop from another terminal for a graceful stop. First installation or an upgrade uses npm.cmd install followed by npm.cmd run setup while the app is stopped.')
table(['Role','Demo email','Password'],[['Owner','ali@secondspark.local','Spark123!'],['Contributor','ahmed@secondspark.local','Spark123!'],['Administrator','admin@secondspark.local','Admin123!']],[1.1,3.65,1.8])
p('Use separate browser profiles, separate browsers, or the tested 127.0.0.1 and localhost origins for independent sessions. Do not share a single origin session between different roles during the demonstration. External portfolio links may require internet to visit; storing and displaying their URLs does not.')
for s in ['Owner publishes a project with required skills, work lists and contribution conditions.','Contributor reviews the project, accepts conditions and applies.','Owner approves the application, creates a milestone and assigns a linked task.','Contributor updates the task through In progress and Done.','Owner completes the milestone and project.','Student reports an issue and administrator records a resolution.','Stop and restart the app to show persisted records.']:bullet(s)
h('15 Conclusion and references')
p('SecondSpark implements a local project revival workflow with controlled collaboration, work tracking and moderation. The evidence supports the scoped university demonstration and its local persistence. Future product work could add institutional email verification, independently verified ownership policies, richer matching, arbitrary custom permission editors, production deployment hardening and broader browser-engine/load coverage.')
p('Primary project sources are the supplied SecondSpark concept, implementation code, Prisma schema/migrations and recorded checks in docs/evidence. Technical reference links below are provided for the technologies and notation used.')
for ref in ['React documentation https://react.dev/learn','NestJS documentation https://docs.nestjs.com/','Prisma documentation https://www.prisma.io/docs/','PostgreSQL documentation https://www.postgresql.org/docs/','PlantUML notation and rendering https://plantuml.com/','Repository setup and scope README.md','Implementation requirements docs/SRS.md','Executed validation evidence docs/evidence/']:p(ref)

# Page numbering is useful for this long academic report.
for section in doc.sections:
    section.footer_distance=Inches(.35)
    footer=section.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT
    if not footer.text:
        r=footer.add_run('SecondSpark  ');r.font.size=Pt(9)
        field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');footer._p.append(field)
settings=doc.settings.element
update=OxmlElement('w:updateFields');update.set(qn('w:val'),'true');settings.append(update)
# Remove inherited Word title rules and explicitly suppress paragraph borders.
for tree in (doc.element,doc.styles.element):
    for border in tree.xpath('.//w:pBdr'):
        border.getparent().remove(border)
for name in ['Title','Subtitle','Heading 1','Heading 2','Heading 3']:
    props=doc.styles[name]._element.get_or_add_pPr();borders=OxmlElement('w:pBdr')
    bottom=OxmlElement('w:bottom');bottom.set(qn('w:val'),'nil');borders.append(bottom);props.append(borders)
path=OUT/'SecondSpark Project Report.docx';doc.save(path)
print(path)
