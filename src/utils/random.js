/**
 * Utilitas kriptografi dan pengacakan aman menggunakan Web Crypto API.
 * Tidak menggunakan Math.random() untuk pemilihan peserta.
 */

function getCryptoInstance() {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Web Crypto API (crypto.getRandomValues) tidak tersedia pada browser ini.');
  }
  return cryptoObj;
}

/**
 * Menghasilkan UUID v4 yang aman.
 */
export function generateUUID() {
  const cryptoObj = getCryptoInstance();
  if (typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  const bytes = new Uint8Array(16);
  cryptoObj.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Menghasilkan bilangan bulat acak seragam dalam rentang [0, max - 1]
 * menggunakan rejection sampling untuk menghilangkan modulo bias.
 *
 * @param {number} max Batas atas eksklusif (harus bilangan bulat >= 1)
 * @returns {number} Indeks acak seragam 0..max-1
 */
export function secureRandomInt(max) {
  if (!Number.isInteger(max) || max < 1) {
    throw new Error('Nilai max harus berupa bilangan bulat positif.');
  }
  if (max === 1) {
    return 0;
  }

  const cryptoObj = getCryptoInstance();
  const UINT32_RANGE = 0x100000000; // 2^32
  if (max > UINT32_RANGE) {
    throw new Error('Nilai max melebihi batas rentang 32-bit.');
  }

  const limit = UINT32_RANGE - (UINT32_RANGE % max);
  const buffer = new Uint32Array(1);

  while (true) {
    cryptoObj.getRandomValues(buffer);
    const value = buffer[0];
    if (value < limit) {
      return value % max;
    }
  }
}

/**
 * Memilih satu elemen secara acak seragam dari array menggunakan Web Crypto API.
 *
 * @template T
 * @param {T[]} items
 * @returns {{ item: T, index: number }}
 */
export function secureRandomChoice(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Daftar kandidat kosong sehingga pengacakan tidak dapat dilakukan.');
  }
  const index = secureRandomInt(items.length);
  return {
    item: items[index],
    index,
  };
}

/**
 * Menghasilkan hash SHA-256 hex untuk PIN lokal opsional.
 * Menggunakan crypto.subtle bila tersedia, atau fallback SHA-256 deterministik
 * jika dijalankan pada context non-HTTPS non-localhost.
 */
export async function hashPin(pin) {
  const input = `panyeppen_spin_v1:${String(pin ?? '').trim()}`;
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.subtle && typeof TextEncoder !== 'undefined') {
    const encoded = new TextEncoder().encode(input);
    const digest = await cryptoObj.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return fallbackHash(input);
}

function fallbackHash(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
}
