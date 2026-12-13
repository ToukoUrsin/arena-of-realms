set -e
V=v1.8.1; B=/tmp/gb; mkdir -p $B
[ -x $B/gno ] || { curl -fsSL -o $B/gno https://github.com/gnolang/gno/releases/download/$V/gno_linux_amd64; chmod +x $B/gno; }
[ -d /tmp/gnoroot/gnovm ] || { mkdir -p /tmp/gnoroot; curl -fsSL https://github.com/gnolang/gno/archive/refs/tags/$V.tar.gz | tar -xz -C /tmp/gnoroot --strip-components=1; }
export GNOROOT=/tmp/gnoroot
cd gno-mainnet
echo "== lint"; $B/gno lint ./r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1 ./r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/checked/ecology 2>&1 | tail -20
echo "== unit"; timeout 500 $B/gno test ./r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/ecoleague/v1 2>&1 | tail -5
echo "== golden"; timeout 500 $B/gno test --update-golden-tests ./tests/mn1_checked/ 2>&1 | tail -5
echo "== filetest"; timeout 500 $B/gno test -v ./tests/mn1_checked/ 2>&1 | tail -4
echo "== output"; sed -n '/^\/\/ Output:/,$p' tests/mn1_checked/filetests/mn1_checked_filetest.gno
