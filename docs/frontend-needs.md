# Front end: what it needs from the server

Status 2026-12-11: the realms are live and the front end reads only the routes in docs/ecology-api.md.

Done:
- /api/eco/quota gives the exact no-wallet entries left; the Release step shows it and disables the no-wallet button at 0.
- POST /api/write takes `eco: true` (app/server.mjs): the writer checks the model's code with the ecology's own dry run
  (POST /api/eco/check) and returns its forecast. The arena's 15-legend dry run timed out (over 100 s) on this machine.
- Builder test entries made through the guest path are labelled in app/public/app.js (BUILDER_TESTS), because the
  chain counts their guest keys as visitors.

Open:
1. Add any further builder test entry's realm path to BUILDER_TESTS in app/public/app.js.
2. Optional: the league realm could carry the builder's guest keys on its builders list, so the chain itself labels them.
