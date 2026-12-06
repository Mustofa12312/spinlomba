const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function pad2(num) {
  return String(num).padStart(2, '0');
}

export function nowISO() {
  return new Date().toISOString();
}

/**
 * Memformat ISO timestamp ke string yang mudah dibaca dalam Bahasa Indonesia.
 */
export function formatDateTime(isoString, format = 'dd/MM/yyyy HH:mm') {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';

  const day = pad2(date.getDate());
  const monthNum = pad2(date.getMonth() + 1);
  const monthName = INDONESIAN_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());

  switch (format) {
    case 'dd MMMM yyyy HH:mm':
      return `${day} ${monthName} ${year} ${hours}:${minutes}`;
    case 'yyyy-MM-dd HH:mm':
      return `${year}-${monthNum}-${day} ${hours}:${minutes}`;
    case 'dd/MM/yyyy HH:mm:ss':
      return `${day}/${monthNum}/${year} ${hours}:${minutes}:${seconds}`;
    case 'dd/MM/yyyy HH:mm':
    default:
      return `${day}/${monthNum}/${year} ${hours}:${minutes}`;
  }
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 10) return 'Baru saja';
  if (diffSeconds < 60) return `${diffSeconds} detik yang lalu`;

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} menit yang lalu`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam yang lalu`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} hari yang lalu`;

  return formatDateTime(isoString, 'dd/MM/yyyy HH:mm');
}

export function formatFileTimestamp(date = new Date()) {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());
  return `${year}${month}${day}_${hours}${minutes}${seconds}`;
}
