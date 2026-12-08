export const APP_NAME = 'Panyeppen';
export const APP_VERSION = '1.0.0';
export const BACKUP_VERSION = '1.1';
export const SCHEMA_VERSION = 2;
export const DB_NAME = 'PanyeppenSpinDB';

export const PARTICIPANT_STATUS = {
  PENDING: 'PENDING',
  DRAWN: 'DRAWN',
};

export const TOPIC_STATUS = {
  CLOSED: 'CLOSED',
  OPENED: 'OPENED',
};

export const CORRECTION_TYPES = {
  CANCEL_TO_PENDING: 'CANCEL_TO_PENDING',
  REPLACE_PARTICIPANT: 'REPLACE_PARTICIPANT',
  MOVE_CATEGORY: 'MOVE_CATEGORY',
};

export const CORRECTION_MODES = {
  REORDER_CONTIGUOUS: 'REORDER_CONTIGUOUS',
  KEEP_GAPS: 'KEEP_GAPS',
};

export const AUDIT_ACTIONS = {
  CATEGORY_CREATE: 'CATEGORY_CREATE',
  CATEGORY_UPDATE: 'CATEGORY_UPDATE',
  CATEGORY_DELETE: 'CATEGORY_DELETE',
  CATEGORY_CASCADE_DELETE: 'CATEGORY_CASCADE_DELETE',
  PARTICIPANT_CREATE: 'PARTICIPANT_CREATE',
  PARTICIPANT_UPDATE: 'PARTICIPANT_UPDATE',
  PARTICIPANT_DELETE: 'PARTICIPANT_DELETE',
  PARTICIPANT_IMPORT: 'PARTICIPANT_IMPORT',
  DRAW_SUCCESS: 'DRAW_SUCCESS',
  DRAW_CORRECTION: 'DRAW_CORRECTION',
  DRAW_RESET: 'DRAW_RESET',
  MAQRO_SAVE: 'MAQRO_SAVE',
  MAQRO_SHUFFLE: 'MAQRO_SHUFFLE',
  MAQRO_OPEN: 'MAQRO_OPEN',
  MAQRO_RESET: 'MAQRO_RESET',
  MAQRO_IMPORT: 'MAQRO_IMPORT',
  BACKUP_EXPORT: 'BACKUP_EXPORT',
  BACKUP_RESTORE: 'BACKUP_RESTORE',
  SETTINGS_UPDATE: 'SETTINGS_UPDATE',
};

export const AUDIT_ACTION_LABELS = {
  [AUDIT_ACTIONS.CATEGORY_CREATE]: 'Tambah Kategori',
  [AUDIT_ACTIONS.CATEGORY_UPDATE]: 'Ubah Kategori',
  [AUDIT_ACTIONS.CATEGORY_DELETE]: 'Hapus Kategori',
  [AUDIT_ACTIONS.CATEGORY_CASCADE_DELETE]: 'Hapus Kategori Berjenjang',
  [AUDIT_ACTIONS.PARTICIPANT_CREATE]: 'Tambah Peserta',
  [AUDIT_ACTIONS.PARTICIPANT_UPDATE]: 'Ubah Peserta',
  [AUDIT_ACTIONS.PARTICIPANT_DELETE]: 'Hapus Peserta',
  [AUDIT_ACTIONS.PARTICIPANT_IMPORT]: 'Import Excel Peserta',
  [AUDIT_ACTIONS.DRAW_SUCCESS]: 'Pengundian Berhasil',
  [AUDIT_ACTIONS.DRAW_CORRECTION]: 'Koreksi Hasil',
  [AUDIT_ACTIONS.DRAW_RESET]: 'Reset Hasil Pengundian',
  [AUDIT_ACTIONS.MAQRO_SAVE]: 'Simpan Fasal Maqro',
  [AUDIT_ACTIONS.MAQRO_SHUFFLE]: 'Acak Isi Nomor Maqro',
  [AUDIT_ACTIONS.MAQRO_OPEN]: 'Buka Nomor Maqro',
  [AUDIT_ACTIONS.MAQRO_RESET]: 'Reset Pilihan Maqro',
  [AUDIT_ACTIONS.MAQRO_IMPORT]: 'Import Excel Maqro',
  [AUDIT_ACTIONS.BACKUP_EXPORT]: 'Export Backup JSON',
  [AUDIT_ACTIONS.BACKUP_RESTORE]: 'Restore Backup JSON',
  [AUDIT_ACTIONS.SETTINGS_UPDATE]: 'Ubah Pengaturan',
};

export const DATE_FORMAT_OPTIONS = [
  { value: 'dd/MM/yyyy HH:mm', label: 'DD/MM/YYYY HH:mm (Contoh: 06/12/2026 18:30)' },
  { value: 'dd MMMM yyyy HH:mm', label: 'DD Bulan YYYY HH:mm (Contoh: 06 Desember 2026 18:30)' },
  { value: 'yyyy-MM-dd HH:mm', label: 'YYYY-MM-DD HH:mm (Contoh: 2026-12-06 18:30)' },
];

export const THEME_OPTIONS = [
  {
    value: 'emerald-gold',
    label: 'Zamrud & Emas (Default 2 Abad Panyeppen)',
    description: 'Nuansa hijau zamrud khas pesantren dengan aksen emas elegan',
  },
  {
    value: 'emerald-classic',
    label: 'Minimalis Terang',
    description: 'Latar bersih dan lembut dengan aksen hijau tenang',
  },
  {
    value: 'high-contrast',
    label: 'Kontras Tinggi (Proyektor/Panggung)',
    description: 'Ketajaman warna dan teks lebih tegas untuk tampilan panggung',
  },
];

export const DEFAULT_EXPORT_FILENAME = 'Hasil_Spin_2_Abad_Panyeppen.xlsx';
export const DEFAULT_LOGO_PATH =
  typeof window !== 'undefined' && window.location?.protocol === 'file:'
    ? './assets/Logo%20Doang.png'
    : '/assets/Logo%20Doang.png';

export const DEFAULT_SETTINGS = {
  id: 'app_settings',
  eventName: 'Musabaqoh Qiroatul Kitab',
  eventSubtitle: 'Dalam Rangka 2 Abad Panyeppen',
  organizerName: 'Panitia 2 Abad Panyeppen',
  operatorName: 'Admin Panitia',
  eventLogo: DEFAULT_LOGO_PATH,
  spinDurationMs: 4500,
  soundEnabled: true,
  requireInstitution: true,
  uniqueRegistrationGlobal: false,
  maqroLockAfterOpen: true,
  dateFormat: 'dd/MM/yyyy HH:mm',
  themePreference: 'emerald-gold',
  pinEnabled: false,
  pinHash: null,
  recoveryHash: null,
};

export const WHEEL_PALETTE = [
  { bg: '#065F46', text: '#FFFFFF', border: '#A7F3D0' },
  { bg: '#F59E0B', text: '#022C22', border: '#FEF3C7' },
  { bg: '#ECFDF5', text: '#064E3B', border: '#059669' },
  { bg: '#0D9488', text: '#FFFFFF', border: '#CCFBF1' },
  { bg: '#D97706', text: '#FFFFFF', border: '#FDE68A' },
  { bg: '#047857', text: '#FFFFFF', border: '#D1FAE5' },
  { bg: '#FEF3C7', text: '#78350F', border: '#D97706' },
  { bg: '#064E3B', text: '#FDE68A', border: '#10B981' },
];

export const EXCEL_TEMPLATE_HEADERS = [
  'Nama Peserta',
  'Asal Lembaga',
  'Kategori',
  'Nomor Registrasi',
  'Catatan',
];

export const MAQRO_TEMPLATE_HEADERS = [
  'Nomor',
  'Nama Kitab',
  'Dari Fasal',
  'Sampai Fasal',
  'Keterangan',
];
