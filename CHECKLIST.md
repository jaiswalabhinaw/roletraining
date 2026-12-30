# Checklist for every new module or change

**This list is the second safety. The first is automatic:** `scripts/feature-guard.py` reads the code
and makes its own list of every file, button, field, heading and function. So a thing that nobody wrote
here is still watched. The guard also stops when a tab or a module file is not named in this list.

Go through this list each time. Do not skip a line. If a line fails, stop and fix it before going live.

## 1. Before the work
- [ ] Save a dated backup with its reason: `bash scripts/backup-site.sh "why"` (it goes to the private repository only, and `BACKUPS.md` keeps the note)
- [ ] For a change in courses or students: download the data too, in Course admin → Backup
- [ ] Write in one line what changes, and what must stay the same

## 2. How to write the change
**A new module**
- [ ] It has its own new file. It adds to the page and does not rewrite an old file
- [ ] It has its own place in Firebase. It does not change the shape of old data
- [ ] If its Firebase rules are not published yet, all old screens still work

**A change in an old file**
- [ ] Change only the lines that are needed. Never replace the whole page
- [ ] Read every changed line, before and after: `git diff`
- [ ] Find every other place that uses the changed function, and check it too
- [ ] Give the changed file a new `?v=` number in each page that loads it
- [ ] Run all old tests, not only the test of the new part

**Something must be removed**
- [ ] Tell the owner the name of each thing, and wait for a clear yes

## 3. Automatic checks
- [ ] `python3 scripts/feature-guard.py` says "Nothing is missing"
- [ ] All journey tests pass: visitor, student, trainer, admin
- [ ] The Google sign-in window opens on: student page, course page, studio, admin
- [ ] Wrong people are refused: visitor, student, another trainer

## 4. Old features that must still work

**Visitor**
- [ ] Home page: banner with Enroll Now, My Learning and Start teaching; videos, all courses, "Teach with us", job alerts
- [ ] Marketplace: search, course cards, trainer page
- [ ] Course page: free lesson, Buy on WhatsApp, Share on WhatsApp, templates, questions and answers
- [ ] No fee, no private video link, no email and no phone number is visible

**Student**
- [ ] Sign-in opens My Home with the right name
- [ ] Home: progress ring, four boxes, next goal, module progress, lesson map, badges, quiz scores, focus, certificate goal, feedback, next batch, templates
- [ ] Buttons at the top: Home, Final exam, Certificate, Courses, and the progress bar
- [ ] Lesson: video, completes by itself, notes, question, files, next lesson, module quiz
- [ ] Exam, certificate, print, LinkedIn, WhatsApp share, QR check page
- [ ] Old progress is still there. Only one device at a time

**Trainer**
- [ ] Register, wait for approval, studio opens
- [ ] My courses: create a course, send for review, take back, see the note of the admin
- [ ] My students, Add a student (request), take a request back
- [ ] Questions, My earnings, Profile
- [ ] Cannot publish, cannot open a course, cannot see another trainer

**Admin**
- [ ] CRM opens, with leads and the Courses tab
- [ ] Today, Courses, Students, Trainers, Sales, Certificates, Reviews, Backup
- [ ] Courses: create, edit, copy, hide, unhide, delete, restore, share
- [ ] Students: add one, add many, change, turn off, fees, report, sort, Excel, sign out of devices
- [ ] My earning: total, this month, each sale, remove a wrong sale
- [ ] Trainers: student requests, approve, share %, pause, review a course, publish, send back

**Other pages**
- [ ] Free LMS page (`free-lms.html`): Start teaching, Start learning, trainer and student steps, questions, Share on WhatsApp
- [ ] Links to the new pages: Courses menu (Free LMS for trainers, and the syllabus of the RFP, Data Centre and Disaster Recovery courses), home "How it works", trainers page, and "Read next" of the RFP, data centre and DR articles
- [ ] Course pages for Google (`rfp-response-course.html`, `data-centre-design-course.html`, `disaster-recovery-course.html`): free lesson, syllabus, Open the course, Buy on WhatsApp. After a lesson name changes run `python3 scripts/course-pages.py`
- [ ] Mock assessment, career kit, calculators, templates, job pages
- [ ] One footer on all public pages. Change it only in `scripts/footer.html`; the bot (`job-seo.yml`) runs `scripts/apply-footer.py`. Colours are in `css/footer.css`. LMS, course app, admin and CRM do not have it
- [ ] Contact page (`contact.html`) and Course delivery page (`delivery-policy.html`): WhatsApp buttons open
- [ ] IT calculators (`calculators/`): menu link, list with search, each page calculates, Compare, Copy, WhatsApp, Save for Excel, Reset

## 5. Phone and look
- [ ] At phone width nothing goes out of the screen
- [ ] Buttons are easy to tap, and the text is easy to read

## 6. Going live
- [ ] Show the owner: what is new, what changed in old files, what is gone (should be nothing)
- [ ] The owner says yes
- [ ] New Firebase rules, if any: give the full file and the order of the steps
- [ ] Push, then compare the live files with the tested files
- [ ] Open the live page once as visitor, student, trainer and admin

## 7. If something is wrong after going live
- Backups are in the private repository, as branches `backup/site-YYYY-MM-DD`
- One file: `git checkout origin/backup/site-YYYY-MM-DD -- path/of/the/file`, test, then push
- The whole site: restore all files from that branch as a new commit. Never erase the history
- A git backup has the pages and the code. Students, progress and courses are in the file from Course admin → Backup

## 8. Module files
| File | What it does |
|---|---|
| `lms/core.js` | Shared: sign-in, links, public part of a course |
| `lms/app.js` | Student: marketplace, course, lesson, quiz, exam, certificate |
| `lms/home.js` | Student: My Home and progress |
| `lms/admin.js` | Admin: courses, students, certificates, reviews, backup |
| `lms/report.js` | Admin: student report |
| `lms/trainers.js` | Admin: trainers, course review, sales |
| `lms/requests.js` | Admin: student requests from trainers |
| `lms/earn.js` | Admin: My earning from trainer courses |
| `lms/studio.js` | Trainer: studio |
| `lms/ask.js` | Trainer: add a student (request) and new students |
| `lms/qrcode.js` | QR code of a certificate |

## 9. After each new module
- [ ] Add its features to part 4 of this list
- [ ] Add a test for it, and save `scripts/feature-baseline.json`
