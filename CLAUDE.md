# RoleBasedTraining.in

Before adding or editing any job in `jobs.json`, read the shared job rules and follow them:
`../jobjila/JOB-RULES.md`, or
https://github.com/jaiswalabhinaw/jobjila/blob/main/JOB-RULES.md

In short: open the source page first; write a full description (100 to 200 words) from the
source only; put the source's own date in `originalPostedDate` and leave it out if there is
none; put the last date in `employerClosingDate`; never post the same job on both sites.
Run `check-jobs.js` from the jobjila repository and fix every STOP line before pushing.

## Never lose a feature
- Before every push run `python3 scripts/feature-guard.py`. If it says STOP, put the missing things back.
- Use `--accept "reason"` only after the owner agreed, in this chat, to remove those exact things. Name each one to the owner first.
- When a page is replaced, compare the old page with the new one, and show the owner what is kept, moved and gone before it goes live.
- Commit `scripts/feature-baseline.json` together with the change.

## Checklist
- For every new module or change, follow `CHECKLIST.md` from top to bottom, and add the new features to it.
- Make a backup first: `bash scripts/backup-site.sh "why"`. It writes the reason in `BACKUPS.md`. Backups go to the private repository only.
- A new module goes in a new file. In an old file change only the lines that are needed, then run all old tests.
