set -e
ROOT=$PWD
V=v1.8.1; B=/tmp/gb; mkdir -p $B
for b in gno; do [ -x $B/$b ] || { curl -fsSL -o $B/$b https://github.com/gnolang/gno/releases/download/$V/${b}_linux_amd64; chmod +x $B/$b; }; done
[ -d /tmp/gnoroot/gnovm ] || { mkdir -p /tmp/gnoroot; curl -fsSL https://github.com/gnolang/gno/archive/refs/tags/$V.tar.gz | tar -xz -C /tmp/gnoroot --strip-components=1; }
export GNOROOT=/tmp/gnoroot
cd gno
echo "== lint"; $B/gno lint ./r/g1ecg734ung4wcxxz9wy6ldy7nn6m952nakfwfc7/finalleaders 2>&1 | tail -20
echo "== golden"; timeout 500 $B/gno test --update-golden-tests ./tests/eco16_finalleaders/ 2>&1 | tail -20
echo "== test"; timeout 500 $B/gno test -v ./tests/eco16_finalleaders/ 2>&1 | tail -30
echo "== output"; sed -n '/^\/\/ Output:/,$p' tests/eco16_finalleaders/filetests/eco16_finalleaders_filetest.gno
