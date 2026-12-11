# Front end: what it needs from the server

The front end (app/public) reads only the routes in docs/ecology-api.md. Until /api/eco/* answers, the live page shows a calm "not answering" state; ?mock=1 shows sample data from app/public/mock with a banner saying so.

1. Deploy the ecology realms on onyx-1 so /api/eco/state, history, league, founding, program and where answer (today: 503 "not deployed"). Nothing else is needed for the first screen, the program view (?p=id) or the league.
2. Guest entry quota for the eco flow: the Release step says "a few entries a day" because no route gives the number. Add `ecoQuota: {left, perDay}` to /api/config (or GET /api/eco/quota) and the page will show the exact count.
3. Parity: ref/ecology_parity.json comes from `gno test` (test VM, test seeds). The Proof section compares it with the live founding shares and says which source each number has. Once the founding run is on chain, re-run the parity script against the chain's shares so the line can say "on chain".
4. Legends source link: the program view links 1980 programs to gnoweb `gno.land/p/<ecology owner>/legends`. If the legends package lives under another address, put its path in /api/eco/state (e.g. `legends`) and the link will use it.
