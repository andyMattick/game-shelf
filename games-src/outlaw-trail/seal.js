/* Outlaw Trail: sealing secrets for 1-v-1 (no DOM). window.OTSeal in the browser, module.exports in Node.
 *  - sha256(text) -> hex: seals ("commitments"). A side publishes sha256(secret + salt) before the other side acts and
 *    opens it later; the other side checks the hash, so nobody can change a sealed choice afterwards.
 *  - A 1-of-3 oblivious transfer (the "simplest OT" of Chou and Orlandi, over the 2048-bit RFC 3526 group): the
 *    Marshal puts his three sealed placements in, the gang's scout takes out exactly one, and the Marshal's device never
 *    learns which one. That is how a scout can look at a target without telling the law where he looked.
 * The numbers are for a parlour game, not a bank: good enough that neither screen can read the other's secrets. */
(function (root) {
  'use strict';
  // ---------- SHA-256 ----------
  const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  function utf8(s) { return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s) : Uint8Array.from(Buffer.from(s, 'utf8')); }
  function unutf8(b) { return typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(b) : Buffer.from(b).toString('utf8'); }
  function sha256bytes(msg) {
    const l = msg.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n); m.set(msg); m[l] = 0x80;
    const bits = l * 8; for (let i = 0; i < 8; i++) m[n - 1 - i] = Math.floor(bits / Math.pow(2, 8 * i)) & 255;
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), W = new Uint32Array(64);
    const ro = (x, k) => (x >>> k) | (x << (32 - k));
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = (m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3];
      for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = (W[i - 16] + (ro(a, 7) ^ ro(a, 18) ^ (a >>> 3)) + W[i - 7] + (ro(b, 17) ^ ro(b, 19) ^ (b >>> 10))) | 0; }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (ro(e, 6) ^ ro(e, 11) ^ ro(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, t2 = ((ro(a, 2) ^ ro(a, 13) ^ ro(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    const out = new Uint8Array(32); for (let i = 0; i < 8; i++) { out[4 * i] = H[i] >>> 24; out[4 * i + 1] = (H[i] >>> 16) & 255; out[4 * i + 2] = (H[i] >>> 8) & 255; out[4 * i + 3] = H[i] & 255; }
    return out;
  }
  const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const unhex = h => Uint8Array.from((h.match(/../g) || []).map(x => parseInt(x, 16)));
  const sha256 = s => hex(sha256bytes(utf8(String(s))));

  // ---------- randomness (never the game's seeded rng: these are the players' private secrets) ----------
  function randomHex(nBytes) {
    const b = new Uint8Array(nBytes || 16);
    const c = root.crypto || (typeof require === 'function' ? require('crypto').webcrypto : null);
    if (c && c.getRandomValues) c.getRandomValues(b); else for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256);
    return hex(b);
  }
  const salt = () => randomHex(16);
  // a seal over any JSON value: { text, seal } where text is what gets opened later
  function seal(value) { const text = JSON.stringify({ v: value, salt: salt() }); return { text, seal: sha256(text) }; }
  function open(text, sealHex) { if (typeof text !== 'string' || sha256(text) !== sealHex) return null; try { return JSON.parse(text).v; } catch (e) { return null; } }

  // ---------- 1-of-n oblivious transfer over RFC 3526 group 14 ----------
  const P = BigInt('0x' + 'ffffffffffffffffc90fdaa22168c234c4c6628b80dc1cd129024e088a67cc74020bbea63b139b22514a08798e3404ddef9519b3cd3a431b302b0a6df25f14374fe1356d6d51c245e485b576625e7ec6f44c42e9a637ed6b0bff5cb6f406b7edee386bfb5a899fa5ae9f24117c4b1fe649286651ece45b3dc2007cb8a163bf0598da48361c55d39a69163fa8fd24cf5f83655d23dca3ad961c62f356208552bb9ed529077096966d670c354e4abc9804f1746c08ca18217c32905e462e36ce3be39e772c180e86039b2783a2ec07a28fb5c55df06f4c52c9de2bcbf6955817183995497cea956ae515d2261898fa051015728e5a8aacaa68ffffffffffffffff');
  const G = 2n;
  function powm(b, e, m) { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }
  const big = h => BigInt('0x' + h), bhex = x => x.toString(16);
  const exponent = () => big(randomHex(32)) | 1n;
  // a keystream from sha256(key:block) XORed over the text
  function xor(keyHex, bytes) { const out = new Uint8Array(bytes.length); for (let j = 0; j * 32 < bytes.length; j++) { const ks = sha256bytes(utf8(keyHex + ':' + j)); for (let i = 0; i < 32 && j * 32 + i < bytes.length; i++) out[j * 32 + i] = bytes[j * 32 + i] ^ ks[i]; } return out; }
  // sender (the Marshal): one key a per round; publishes A
  function otSender() { const a = exponent(); return { a: bhex(a), A: bhex(powm(G, a, P)) }; }
  // receiver (the gang's scout) picks c: publishes B, keeps b
  function otChoose(Ahex, c) { const b = exponent(), A = big(Ahex); const B = powm(G, b, P) * powm(A, BigInt(c), P) % P; return { b: bhex(b), B: bhex(B) }; }
  // sender answers B with every message locked under its own key; he can't tell which one the scout can open
  function otAnswer(sender, Bhex, messages) {
    const a = big(sender.a), A = big(sender.A), B = big(Bhex), Ainv = powm(A, P - 2n, P);
    return messages.map((m, i) => { const k = sha256(bhex(powm(B * powm(Ainv, BigInt(i), P) % P, a, P))); return hex(xor(k, utf8(m))); });
  }
  // receiver opens the one he chose
  function otOpen(Ahex, chooser, answers, c) { const k = sha256(bhex(powm(big(Ahex), big(chooser.b), P))); try { return unutf8(xor(k, unhex(answers[c]))); } catch (e) { return null; } }

  const Seal = { sha256, salt, randomHex, seal, open, otSender, otChoose, otAnswer, otOpen };
  if (typeof module !== 'undefined' && module.exports) module.exports = Seal; else root.OTSeal = Seal;
})(typeof window !== 'undefined' ? window : globalThis);
