// signer.mjs: signs gno.land transactions in this process, from the key's mnemonic, so a transaction costs no
// gnokey key decryption (gnokey's keybase decrypts with bcrypt, about 0.3 s of processor time per command,
// which a shared CPU that has used up its burst runs at 1/16 speed). gnokey still encodes and broadcasts
// (gnokey broadcast reads the signed amino JSON); only the signature is made here.
// Derivation: BIP39 seed, BIP32 path 44'/118'/account'/0/index (what gnokey add --recover uses);
// signature: secp256k1 ECDSA over sha256 of the sorted amino JSON sign document, low S (tm2 rejects high S).
import crypto from "node:crypto";

const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const b2n = (b) => BigInt("0x" + Buffer.from(b).toString("hex"));
const n2b = (n) => Buffer.from(n.toString(16).padStart(64, "0"), "hex");
const u32 = (i) => { const b = Buffer.alloc(4); b.writeUInt32BE(i >>> 0); return b; };
const hmac = (key, data) => crypto.createHmac("sha512", key).update(data).digest();
function ecdh(priv) { const e = crypto.createECDH("secp256k1"); e.setPrivateKey(priv); return e; }

export function derive(mnemonic, index = 0, account = 0) {
  const seed = crypto.pbkdf2Sync(Buffer.from(mnemonic.trim().normalize("NFKD"), "utf8"), Buffer.from("mnemonic", "utf8"), 2048, 64, "sha512");
  let I = hmac("Bitcoin seed", seed), k = I.subarray(0, 32), c = I.subarray(32);
  for (const [i, hard] of [[44, true], [118, true], [account, true], [0, false], [index, false]]) {
    const data = hard ? Buffer.concat([Buffer.alloc(1), k, u32(i + 0x80000000)]) : Buffer.concat([ecdh(k).getPublicKey(null, "compressed"), u32(i)]);
    I = hmac(c, data);
    k = n2b((b2n(I.subarray(0, 32)) + b2n(k)) % N); c = I.subarray(32);
  }
  return k;
}

// bech32 (BIP173)
const CS = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
function polymod(v) { const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1; for (const x of v) { const t = c >> 25; c = ((c & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((t >> i) & 1) c ^= G[i]; } return c; }
function bech32(hrp, bytes) {
  const d = []; let acc = 0, bits = 0;
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; d.push((acc >> bits) & 31); } }
  if (bits) d.push((acc << (5 - bits)) & 31);
  const ex = [...[...hrp].map((ch) => ch.charCodeAt(0) >> 5), 0, ...[...hrp].map((ch) => ch.charCodeAt(0) & 31)];
  const pm = polymod([...ex, ...d, 0, 0, 0, 0, 0, 0]) ^ 1;
  const cs = [0, 1, 2, 3, 4, 5].map((i) => (pm >> (5 * (5 - i))) & 31);
  return hrp + "1" + [...d, ...cs].map((x) => CS[x]).join("");
}

// Go's encoding/json of a value decoded into interface{} (what tm2's MustSortJSON does): keys sorted, no spaces,
// and <, >, &, U+2028, U+2029 escaped
export function sortedJSON(v) {
  if (Array.isArray(v)) return "[" + v.map(sortedJSON).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map((k) => goStr(k) + ":" + sortedJSON(v[k])).join(",") + "}";
  if (typeof v === "string") return goStr(v);
  return JSON.stringify(v);
}
const goStr = (s) => JSON.stringify(s).replace(/[<>&\u2028\u2029]/g, (ch) => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));

const feeCoins = (s) => { const m = /^(\d+)([a-z][a-z0-9/]*)$/.exec(String(s || "")); return m && m[1] !== "0" ? [{ amount: String(BigInt(m[1])), denom: m[2] }] : []; };
const amino = (m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length)));

export function keyFrom(mnemonic, index = 0) {
  const priv = derive(mnemonic, index), e = ecdh(priv);
  const pub = e.getPublicKey(null, "compressed"), full = e.getPublicKey(null, "uncompressed");
  const addr = bech32("g", crypto.createHash("ripemd160").update(crypto.createHash("sha256").update(pub).digest()).digest());
  const key = crypto.createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "secp256k1", d: priv.toString("base64url"), x: full.subarray(1, 33).toString("base64url"), y: full.subarray(33).toString("base64url") } });
  const pubKey = crypto.createPublicKey(key);
  return {
    addr, pub,
    // the sign bytes of tm2's std.GetSignaturePayload (gno v1.8.1 tm2/pkg/std/doc.go): the sign document with the
    // fee as a coin list and the gas as a string, amino JSON (an empty list is left out), keys sorted
    signBytes: (tx, chainId, accountNumber, sequence) => Buffer.from(sortedJSON({ chain_id: chainId, account_number: String(accountNumber), sequence: String(sequence),
      fee: { amount: feeCoins(tx.fee.gas_fee), gas: String(tx.fee.gas_wanted) }, msgs: tx.msg.map(amino), memo: tx.memo || "" }), "utf8"),
    sign(bytes) {
      const sig = crypto.sign("sha256", bytes, { key, dsaEncoding: "ieee-p1363" });
      let s = b2n(sig.subarray(32));
      if (s > N / 2n) s = N - s;
      return Buffer.concat([sig.subarray(0, 32), n2b(s)]);
    },
    verify: (bytes, sig) => crypto.verify("sha256", bytes, { key: pubKey, dsaEncoding: "ieee-p1363" }, sig),
  };
}

// a signed tx (amino JSON) for gnokey broadcast
export function signTx(k, tx, chainId, accountNumber, sequence) {
  const sig = k.sign(k.signBytes(tx, chainId, accountNumber, sequence));
  return { ...tx, signatures: [{ pub_key: { "@type": "/tm.PubKeySecp256k1", value: k.pub.toString("base64") }, signature: sig.toString("base64") }] };
}
