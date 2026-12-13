#!/usr/bin/env bash
# measures the deposit and gas of deploying our packages, on a local gnodev chain (gno v1.8.1, the same VM gas as Onyx
# and gnoland-1 by simulation), with every path moved from our address to test1's (same length, so the same bytes)
set -uo pipefail
ROOT=$PWD
V=v1.8.1; B=/tmp/gb; mkdir -p $B /tmp/mc
for b in gnodev gnokey gno; do [ -x $B/$b ] || { curl -fsSL -o $B/$b https://github.com/gnolang/gno/releases/download/$V/${b}_linux_amd64; chmod +x $B/$b; }; done
[ -d /tmp/gnoroot/examples ] || { mkdir -p /tmp/gnoroot; curl -fsSL https://github.com/gnolang/gno/archive/refs/tags/$V.tar.gz | tar -xz -C /tmp/gnoroot --strip-components=1; }
export GNOROOT=/tmp/gnoroot PATH=$B:$PATH
MN="source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"
H=/tmp/mchome; mkdir -p $H
printf '%s\n%s\n%s\n' "$MN" pw pw | gnokey add -recover -insecure-password-stdin -home $H test1 >/dev/null 2>&1 || true
mkdir -p /tmp/mcempty && cd /tmp/mcempty
gnodev local -no-watch -interactive=false -root $GNOROOT -node-rpc-listener 127.0.0.1:26657 -web-listener 127.0.0.1:8888 -empty-blocks -empty-blocks-interval 1 > /tmp/mc/gnodev.log 2>&1 &
for i in $(seq 1 240); do curl -sf 127.0.0.1:26657/status >/dev/null 2>&1 && break; sleep 1; done
cd $ROOT
echo "gnodev up $(date +%T)"
timeout 900 node .exp/mainnet-cost-arena.mjs
