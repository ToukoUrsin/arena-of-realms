#!/usr/bin/env bash
# e2e-eco-local.sh: the ecology end to end on a local in-memory chain (gnodev,
# chain id "dev"), before Onyx: gnodev loads the workspace gno/ (the realms
# under the admin namespace), tools/deploy-eco.mjs plays the league's founding
# queue, the ecology's founding run and the demo entries, then app/server.mjs
# serves /api/eco/* against that chain and a no-wallet guest entry goes through
# check, fund, deploy, enter, league and ecology. Writes ref/e2e-eco-local.json.
# Run it on a throwaway machine (it downloads gno v1.8.1): drun -- tools/e2e-eco-local.sh
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
V=v1.8.1; B=/tmp/gb; mkdir -p $B /tmp/e2e
for b in gnodev gnokey gno; do [ -x $B/$b ] || { curl -fsSL -o $B/$b https://github.com/gnolang/gno/releases/download/$V/${b}_linux_amd64; chmod +x $B/$b; }; done
[ -d /tmp/gnoroot/examples ] || { mkdir -p /tmp/gnoroot; curl -fsSL https://github.com/gnolang/gno/archive/refs/tags/$V.tar.gz | tar -xz -C /tmp/gnoroot --strip-components=1; }
export GNOROOT=/tmp/gnoroot GNO=$B/gno GNOKEY=$B/gnokey PATH=$B:$PATH
# test1 is gnodev's premined key; its mnemonic is the public one from the gno repository
MN="source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"
H=/tmp/e2ehome; mkdir -p $H
printf '%s\n%s\n%s\n' "$MN" pw pw | gnokey add -recover -insecure-password-stdin -home $H test1 >/dev/null 2>&1 || true
cd $ROOT/gno
gnodev local -no-watch -interactive=false -root $GNOROOT -node-rpc-listener 127.0.0.1:26657 -web-listener 127.0.0.1:8888 -empty-blocks -empty-blocks-interval 1 > /tmp/e2e/gnodev.log 2>&1 &
for i in $(seq 1 180); do curl -sf 127.0.0.1:26657/status >/dev/null 2>&1 && break; sleep 1; done
curl -sf 127.0.0.1:26657/status >/dev/null || { tail -50 /tmp/e2e/gnodev.log; exit 1; }
cd $ROOT
T0=$(date +%s)
GNO_KEYBASE_PASSWORD=pw node tools/deploy-eco.mjs --rpc http://127.0.0.1:26657 --chain dev --key test1 --home $H --log /tmp/e2e/log.jsonl --only found,demo --budget 100000 2> /tmp/e2e/deploy.err || { tail -40 /tmp/e2e/deploy.err; tail -40 /tmp/e2e/gnodev.log; exit 1; }
T1=$(date +%s)
APP_SECRET=e2e PORT=8090 GNO_RPC=http://127.0.0.1:26657 GNO_CHAIN=dev GNOWEB=http://127.0.0.1:8888 TREASURY_MNEMONIC="$MN" ECODRY=$ROOT/tools/ecodry \
  KEYHOME=/tmp/e2e/keys ROUNDS=off ECO_TICK=off TREASURY_RESERVE=1000000 node app/server.mjs > /tmp/e2e/server.log 2>&1 &
for i in $(seq 1 30); do curl -sf 127.0.0.1:8090/api/config >/dev/null 2>&1 && break; sleep 1; done
S=http://127.0.0.1:8090
get() { curl -s -m 120 -w '\n%{http_code}' "$S$1" > "/tmp/e2e/$2.out"; }
get /api/eco/state state; get "/api/eco/history?stride=10" history; get "/api/eco/program?id=1980/tft" prog_tft
get /api/eco/matrix matrix; get /api/eco/founding founding; get /api/eco/league league; get /api/eco/stuck stuck
get "/api/eco/program?id=1980/nobody" prog_missing
DEMO=$(node -e 'const l=require("fs").readFileSync("/tmp/e2e/log.jsonl","utf8").trim().split("\n").map(JSON.parse).find(x=>/^eco:demo:.*:result$/.test(x.step)); console.log(l?l.path:"")')
get "/api/eco/where?path=$DEMO" where_demo
post() { curl -s -m 200 -w '\n%{http_code}' -H 'content-type: application/json' -b /tmp/e2e/cj -c /tmp/e2e/cj -d "$2" "$S$1" > "/tmp/e2e/$3.out"; }
post /api/eco/check '{"name":"Grim","body":"for _, m := range theirs {\n\tif m == D {\n\t\treturn D\n\t}\n}\nreturn C"}' check_ok
post /api/eco/check '{"name":"Broken","body":"return X"}' check_compile
post /api/eco/check '{"name":"Crasher","body":"if len(theirs) == 8 {\n\tpanic(\"boom\")\n}\nreturn C"}' check_panic
post /api/eco/wrap '{"name":"Grim","author":"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5","body":"for _, m := range theirs {\n\tif m == D {\n\t\treturn D\n\t}\n}\nreturn C"}' wrap
post /api/eco/enter '{"name":"Grudge after two","body":"d := 0\nfor _, m := range theirs {\n\tif m == D {\n\t\td++\n\t}\n}\nif d >= 2 {\n\treturn D\n}\nreturn C"}' enter
JOB=$(head -1 /tmp/e2e/enter.out | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).job||"")}catch{console.log("")}})')
if [ -n "$JOB" ]; then for i in $(seq 1 200); do curl -s "$S/api/job?id=$JOB" > /tmp/e2e/job.json; grep -q '"done":true' /tmp/e2e/job.json && break; sleep 3; done; fi
get /api/eco/state state_after
curl -s -m 60 -w '\n%{http_code}' "http://127.0.0.1:8888/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1" > /tmp/e2e/gnoweb_eco.out || true
curl -s -m 60 -w '\n%{http_code}' "http://127.0.0.1:8888/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecology/v1:prog/1980/tft" > /tmp/e2e/gnoweb_prog.out || true
curl -s -m 60 -w '\n%{http_code}' "http://127.0.0.1:8888/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/rps/v1" > /tmp/e2e/gnoweb_rps.out || true
T2=$(date +%s)
node tools/e2e-eco-summary.mjs /tmp/e2e $T0 $T1 $T2 > ref/e2e-eco-local.json
cat ref/e2e-eco-local.json | head -c 4000
