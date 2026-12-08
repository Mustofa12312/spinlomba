const ARABIC_SCRIPT_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * Mengecek apakah string mengandung aksara Arab (termasuk harokat/tanda baca Arab).
 */
export function hasArabicScript(value) {
  if (value === null || value === undefined) return false;
  return ARABIC_SCRIPT_REGEX.test(String(value));
}

/**
 * Menentukan arah penulisan teks:
 * - 'rtl' / 'ltr' jika dipaksa secara manual
 * - 'auto': mengembalikan 'rtl' jika ada aksara Arab agar tanda kurung/angka tetap rapi,
 *   dan 'ltr' untuk teks Latin.
 */
export function resolveTextDirection(value, mode = 'auto') {
  if (mode === 'rtl' || mode === 'ltr') return mode;
  return hasArabicScript(value) ? 'rtl' : 'ltr';
}

/**
 * Mengembalikan properti DOM { dir, className } untuk elemen teks Arab maupun Latin.
 */
export function getArabicTextProps(value, extraArabicClass = '', mode = 'auto') {
  const dir = resolveTextDirection(value, mode);
  if (dir === 'rtl') {
    return {
      dir: 'rtl',
      className: `font-arabic text-right ${extraArabicClass}`.trim(),
    };
  }
  return {
    dir: 'ltr',
    className: '',
  };
}
