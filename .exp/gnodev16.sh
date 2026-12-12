#!/usr/bin/env bash
# finalleaders on a local gnodev chain: season 1 founded, a population claim posted to checked/ecology, then
# finalleaders.Record refused while the claim is Open and accepted once it is Final (300 blocks of 1 s)
set -uo pipefail
ROOT=$PWD
V=v1.8.1; B=/tmp/gb; mkdir -p $B /tmp/e2e
for b in gnodev gnokey gno; do [ -x $B/$b ] || { curl -fsSL -o $B/$b https://github.com/gnolang/gno/releases/download/$V/${b}_linux_amd64; chmod +x $B/$b; }; done
[ -d /tmp/gnoroot/examples ] || { mkdir -p /tmp/gnoroot; curl -fsSL https://github.com/gnolang/gno/archive/refs/tags/$V.tar.gz | tar -xz -C /tmp/gnoroot --strip-components=1; }
export GNOROOT=/tmp/gnoroot GNO=$B/gno GNOKEY=$B/gnokey PATH=$B:$PATH
MN="source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"
H=/tmp/e2ehome; mkdir -p $H
printf '%s\n%s\n%s\n' "$MN" pw pw | gnokey add -recover -insecure-password-stdin -home $H test1 >/dev/null 2>&1 || true
cd $ROOT/gno
gnodev local -no-watch -interactive=false -root $GNOROOT -node-rpc-listener 127.0.0.1:26657 -web-listener 127.0.0.1:8888 -empty-blocks -empty-blocks-interval 1 > /tmp/e2e/gnodev.log 2>&1 &
for i in $(seq 1 240); do curl -sf 127.0.0.1:26657/status >/dev/null 2>&1 && break; sleep 1; done
curl -sf 127.0.0.1:26657/status >/dev/null || { tail -50 /tmp/e2e/gnodev.log; exit 1; }
cd $ROOT
echo "gnodev up $(date +%T)"
GNO_KEYBASE_PASSWORD=pw timeout 900 node tools/deploy-eco.mjs --rpc http://127.0.0.1:26657 --chain dev --key test1 --home $H --log /tmp/e2e/log.jsonl --only found --budget 100000 2> /tmp/e2e/deploy.err || { echo "deploy-eco failed"; tail -20 /tmp/e2e/deploy.err; }
echo "founded $(date +%T)"
timeout 900 node .exp/gnodev16.mjs
