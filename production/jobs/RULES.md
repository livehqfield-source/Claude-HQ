# Production job rules (every production session follows these first)

Each job has a status file `production/jobs/<job>.md` and, while a session works on it, a lock `production/jobs/<job>.lock`.
A safety-net schedule starts every job every 2 hours, so work continues automatically after the owner's
Claude usage limit resets. Therefore, at the very start of a session:

1. `git pull --rebase origin main`.
2. If the job file's first line is `STATUS: DONE`, stop immediately: do nothing else.
3. If `<job>.lock` exists and the UTC time in it is less than 2 hours old, another session is working: stop immediately.
4. Otherwise write the current UTC time (ISO) to `<job>.lock`, commit "<job>: session started" and push.
5. While working, refresh the lock (write the new time, commit, push) at least every hour, and commit/push finished
   work as you go (scripts, code, the job file), so a session cut off by the usage limit loses little.
6. At the end: delete the lock, update the job file, commit and push. When everything in the job is finished,
   make `STATUS: DONE` the first line of the job file (later runs then stop at once and cost almost nothing).
