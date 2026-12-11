"""Exact parity of the noisy league's match results with an independent Python port.

The noisy league (gno.land/r/<admin>/noisy/league) plays every pair of
programs five games; in each game every move a player sees of its opponent is
misread (flipped) with probability Noise/10,000 = 1%. All randomness comes from
the member's seed, revealed on chain by Seed(i) after the member's matches:

  Len(seed, j, i, g)       = 100 + word(sha256(seed|len|j|i|g)) % 100
  noiseBase(seed,j,i,g,s)  = word(sha256(seed|noise|j|i|g|s))
  misread(base, t)         = splitmix64(base + (t+1)*0x9e3779b97f4a7c15) % 10000 < 100

(word = the first 8 bytes of the digest, big-endian). This script re-derives
every game of every pair whose two programs it has ported (the deterministic
ones: Tit For Tat, Grudger, Davis and Shubik of 1980, and the rules of the
entries), sums points and moves over the five games, and compares them with
the league's stored cells (CellsJSON, 4 bytes per opponent: points, moves).

Input: a JSON file {"source", "cells": CellsJSON, "seeds": [Seed(0), ...]}.
Run: python3 -I ref/noisy_parity.py INPUT.json
"""
import hashlib
import json
import sys

MIN_LEN, MAX_LEN, NOISE, GAMES = 100, 199, 100, 5
M64 = (1 << 64) - 1
C, D = 0, 1
SCORE = {(C, C): 3, (C, D): 0, (D, C): 5, (D, D): 1}


def word(b):
    return int.from_bytes(hashlib.sha256(b).digest()[:8], "big")


def key(seed, tag, *xs):
    return seed + ("|" + tag + "|" + "|".join(str(x) for x in xs)).encode()


def length(seed, j, i, g):
    return MIN_LEN + word(key(seed, "len", j, i, g)) % (MAX_LEN - MIN_LEN + 1)


def splitmix(z):
    z = ((z ^ (z >> 30)) * 0xBF58476D1CE4E5B9) & M64
    z = ((z ^ (z >> 27)) * 0x94D049BB133111EB) & M64
    return z ^ (z >> 31)


def misread(base, t):
    return splitmix((base + (t + 1) * 0x9E3779B97F4A7C15) & M64) % 10000 < NOISE


# ---- the ported programs: move(mine, theirs) with theirs as this player sees it


class TFT:
    def move(self, mine, theirs):
        return theirs[-1] if theirs else C


class Grudger:
    grudge = False

    def move(self, mine, theirs):
        if theirs and theirs[-1] == D:
            self.grudge = True
        return D if self.grudge else C


class Davis:
    grudge = False

    def move(self, mine, theirs):
        if theirs and theirs[-1] == D:
            self.grudge = True
        return C if len(theirs) < 10 or not self.grudge else D


class Shubik:
    def __init__(self):
        self.ret, self.ret_len, self.ret_rem = False, 0, 0

    def dec(self):
        if self.ret:
            self.ret_rem -= 1
            if self.ret_rem == 0:
                self.ret = False

    def move(self, mine, theirs):
        n = len(theirs)
        if n == 0:
            return C
        if self.ret:
            self.dec()
            return D
        if theirs[n - 1] == D and mine[n - 1] == C:
            self.ret = True
            self.ret_len += 1
            self.ret_rem = self.ret_len
            self.dec()
            return D
        return C


class TF2T:  # Tit for Two Tats and the entries with the same rule
    def move(self, mine, theirs):
        return D if len(theirs) >= 2 and theirs[-1] == D and theirs[-2] == D else C


class AllD:
    def move(self, mine, theirs):
        return D


class GenerousTFT:  # "forgive every tenth defection"
    def move(self, mine, theirs):
        n = len(theirs)
        return D if n > 0 and theirs[-1] == D and n % 10 != 0 else C


class ThreeStrike:
    def move(self, mine, theirs):
        n = len(theirs)
        if n == 0 or (n + 1) % 10 == 0:
            return C
        for i in range(n - 1, 1, -1):
            if theirs[i] == D and theirs[i - 1] == D and theirs[i - 2] == D:
                return D
        return theirs[n - 1]


class TwoBetrayalForgiver:
    def move(self, mine, theirs):
        n = len(theirs)
        if n == 0 or mine[n - 1] == D:
            return C
        return D if n >= 2 and theirs[-1] == D and theirs[-2] == D else C


PORTS = {
    "1980/tft": TFT, "1980/grudger": Grudger, "1980/davis": Davis, "1980/shubik": Shubik,
    "ecotf2t": TF2T, "twobetrayalstrike4780": TF2T, "patientechodfb7": TF2T, "forgivingcopycat0b3c": TF2T,
    "ecoalld": AllD, "generoustitfortatb724": GenerousTFT, "threestrikecopy020b": ThreeStrike,
    "twobetrayalforgiver8fa3": TwoBetrayalForgiver,
    # the test entries of gno/tests
    "noisycopycat": TFT,
}


def port(mid):
    return PORTS.get(mid) or PORTS.get(mid.rsplit("/", 1)[-1])


def game(sa, sb, seed, j, i, g):
    n = length(seed, j, i, g)
    a, b = sa(), sb()
    na, nb = word(key(seed, "noise", j, i, g, 0)), word(key(seed, "noise", j, i, g, 1))
    ha, hb, va, vb = [], [], [], []
    pa = pb = xa_n = xb_n = 0
    for t in range(n):
        ma, mb = a.move(ha, va), b.move(hb, vb)
        ha.append(ma)
        hb.append(mb)
        xa, xb = misread(na, t), misread(nb, t)
        va.append(mb ^ 1 if xa else mb)
        vb.append(ma ^ 1 if xb else ma)
        xa_n += xa
        xb_n += xb
        pa += SCORE[(ma, mb)]
        pb += SCORE[(mb, ma)]
    return pa, pb, n, xa_n + xb_n


def cell(cells, i, j):
    h = cells[i][8 * j: 8 * j + 8]
    if len(h) < 8:
        return 0, 0
    return int(h[0:4], 16), int(h[4:8], 16)


def main(path):
    with open(path) as f:
        inp = json.load(f)
    cj = inp["cells"]
    if cj.get("cellBytes") != 4 or cj.get("games") != GAMES:
        raise SystemExit("not a noisy league's CellsJSON")
    ids = [m["id"] for m in cj["members"]]
    done, cells = cj["done"], cj["cells"]
    checked, bad, misreads, moves = 0, [], 0, 0
    for i in range(done):
        if cj["members"][i]["benched"] or not port(ids[i]):
            continue
        seed = bytes.fromhex(inp["seeds"][i])
        for j in range(i + 1):
            if cj["members"][j]["benched"] or not port(ids[j]):
                continue
            pa = pb = n = 0
            for g in range(GAMES):
                a, b, m, x = game(port(ids[j]), port(ids[i]), seed, j, i, g)
                pa, pb, n, misreads, moves = pa + a, pb + b, n + m, misreads + x, moves + 2 * m
            want = [(i, j, pb, n)] + ([(j, i, pa, n)] if j != i else [])
            for (r, c, p, nn) in want:
                got = cell(cells, r, c)
                checked += 1
                if got != (p, nn):
                    bad.append({"row": ids[r], "col": ids[c], "chain": got, "python": (p, nn)})
    ported = sorted({x for x in ids if port(x)})
    out = {
        "source": inp.get("source"),
        "members": len(ids),
        "ported": ported,
        "cellsChecked": checked,
        "cellsDiffering": len(bad),
        "differing": bad[:20],
        "movesReplayed": moves,
        "misreadsDrawn": misreads,
        "misreadRate": misreads / moves if moves else None,
        "rule": "points and moves of every ported pair, summed over 5 games, equal the chain's cell exactly",
    }
    print(json.dumps(out, indent=1))
    if bad:
        sys.exit(1)


main(sys.argv[1])
