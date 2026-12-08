import {
  APP_NAME,
  CORRECTION_MODES,
  CORRECTION_TYPES,
  PARTICIPANT_STATUS,
  SCHEMA_VERSION,
  TOPIC_STATUS,
} from './constants.js';

export function normalizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim().replace(/\s+/g, ' ');
}

export function normalizeMultilineText(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim().replace(/[ \t]+/g, ' '))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function normalizeCategoryCode(code) {
  return normalizeText(code).toUpperCase();
}

export function validateCategoryInput({ code, name, description }) {
  const errors = {};
  const normalizedCode = normalizeCategoryCode(code);
  const normalizedName = normalizeText(name);
  const normalizedDescription = normalizeText(description);

  if (!normalizedCode) {
    errors.code = 'Kode kategori wajib diisi (contoh: ULA, WUSTHO, ULYA).';
  } else if (normalizedCode.length > 24) {
    errors.code = 'Kode kategori maksimal 24 karakter.';
  } else if (!/^[A-Z0-9_-]+$/.test(normalizedCode)) {
    errors.code = 'Kode kategori hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_).';
  }

  if (!normalizedName) {
    errors.name = 'Nama kategori wajib diisi.';
  } else if (normalizedName.length > 100) {
    errors.name = 'Nama kategori maksimal 100 karakter.';
  }

  if (normalizedDescription.length > 500) {
    errors.description = 'Deskripsi kategori maksimal 500 karakter.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      code: normalizedCode,
      name: normalizedName,
      description: normalizedDescription,
    },
  };
}

export function validateParticipantInput(
  { name, institution, categoryId, registrationNumber, notes },
  { requireInstitution = true } = {}
) {
  const errors = {};
  const normalizedName = normalizeText(name);
  const normalizedInstitution = normalizeText(institution);
  const normalizedCategoryId = normalizeText(categoryId);
  const normalizedRegNo = normalizeText(registrationNumber);
  const normalizedNotes = normalizeText(notes);

  if (!normalizedName) {
    errors.name = 'Nama peserta wajib diisi.';
  } else if (normalizedName.length > 150) {
    errors.name = 'Nama peserta maksimal 150 karakter.';
  }

  if (requireInstitution && !normalizedInstitution) {
    errors.institution = 'Asal lembaga wajib diisi sesuai pengaturan panitia.';
  } else if (normalizedInstitution.length > 150) {
    errors.institution = 'Asal lembaga maksimal 150 karakter.';
  }

  if (!normalizedCategoryId) {
    errors.categoryId = 'Kategori lomba wajib dipilih.';
  }

  if (normalizedRegNo.length > 50) {
    errors.registrationNumber = 'Nomor registrasi maksimal 50 karakter.';
  }

  if (normalizedNotes.length > 500) {
    errors.notes = 'Catatan maksimal 500 karakter.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      name: normalizedName,
      institution: normalizedInstitution,
      categoryId: normalizedCategoryId,
      registrationNumber: normalizedRegNo || null,
      notes: normalizedNotes || null,
    },
  };
}

export function validateCorrectionInput({
  type,
  reason,
  sequenceMode,
  replacementParticipantId,
  targetCategoryId,
}) {
  const errors = {};
  const normalizedReason = normalizeText(reason);

  if (!Object.values(CORRECTION_TYPES).includes(type)) {
    errors.type = 'Jenis koreksi tidak valid.';
  }

  if (!normalizedReason) {
    errors.reason = 'Alasan koreksi wajib diisi untuk keperluan audit panitia.';
  } else if (normalizedReason.length < 5) {
    errors.reason = 'Alasan koreksi minimal 5 karakter agar dapat ditelusuri dengan jelas.';
  }

  if (
    type !== CORRECTION_TYPES.REPLACE_PARTICIPANT &&
    !Object.values(CORRECTION_MODES).includes(sequenceMode)
  ) {
    errors.sequenceMode = 'Pilih metode penanganan nomor urut peserta lain.';
  }

  if (type === CORRECTION_TYPES.REPLACE_PARTICIPANT && !normalizeText(replacementParticipantId)) {
    errors.replacementParticipantId = 'Pilih peserta pengganti yang masih berstatus PENDING.';
  }

  if (type === CORRECTION_TYPES.MOVE_CATEGORY && !normalizeText(targetCategoryId)) {
    errors.targetCategoryId = 'Pilih kategori tujuan pemindahan peserta.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      type,
      reason: normalizedReason,
      sequenceMode: sequenceMode || CORRECTION_MODES.REORDER_CONTIGUOUS,
      replacementParticipantId: normalizeText(replacementParticipantId),
      targetCategoryId: normalizeText(targetCategoryId),
    },
  };
}

export function validatePinInput(pin) {
  const trimmed = String(pin ?? '').trim();
  if (!/^\d{4,6}$/.test(trimmed)) {
    return {
      valid: false,
      error: 'PIN harus berupa 4 hingga 6 digit angka.',
    };
  }
  return { valid: true, error: null, pin: trimmed };
}

/**
 * Validasi struktur, versi skema, dan integritas relasi file backup JSON.
 */
export function validateBackupData(data) {
  const errors = [];

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, errors: ['Format JSON backup tidak valid (bukan objek JSON).'] };
  }

  if (data.appName !== APP_NAME && data.appName !== 'Panyeppen Spin') {
    errors.push(`File backup bukan berasal dari aplikasi ${APP_NAME}.`);
  }

  if (!data.backupVersion || typeof data.backupVersion !== 'string') {
    errors.push('Field "backupVersion" tidak ditemukan atau tidak valid.');
  }

  if (typeof data.schemaVersion !== 'number' || !Number.isInteger(data.schemaVersion)) {
    errors.push('Field "schemaVersion" tidak ditemukan atau bukan angka.');
  } else if (data.schemaVersion < 1 || data.schemaVersion > SCHEMA_VERSION) {
    errors.push(
      `Versi skema backup (v${data.schemaVersion}) tidak kompatibel dengan versi aplikasi saat ini (v${SCHEMA_VERSION}).`
    );
  }

  if (!data.exportedAt || Number.isNaN(new Date(data.exportedAt).getTime())) {
    errors.push('Timestamp "exportedAt" tidak valid.');
  }

  const requiredArrays = ['categories', 'participants', 'drawResults', 'drawHistory', 'auditLogs'];
  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      errors.push(`Tabel "${key}" harus berupa array.`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Validasi entitas dan relasi antar tabel
  const categoryIds = new Set();
  const categoryCodes = new Set();

  for (let i = 0; i < data.categories.length; i += 1) {
    const cat = data.categories[i];
    if (!cat || typeof cat !== 'object' || !cat.id || !cat.code || !cat.name) {
      errors.push(`Data kategori pada indeks ${i} tidak lengkap (wajib id, code, name).`);
      continue;
    }
    if (categoryIds.has(cat.id)) {
      errors.push(`Duplikasi ID kategori "${cat.id}" pada file backup.`);
    }
    const normCode = normalizeCategoryCode(cat.code);
    if (categoryCodes.has(normCode)) {
      errors.push(`Duplikasi kode kategori "${cat.code}" pada file backup.`);
    }
    categoryIds.add(cat.id);
    categoryCodes.add(normCode);
  }

  const participantMap = new Map();
  for (let i = 0; i < data.participants.length; i += 1) {
    const p = data.participants[i];
    if (!p || typeof p !== 'object' || !p.id || !p.name || !p.categoryId) {
      errors.push(`Data peserta pada indeks ${i} tidak lengkap (wajib id, name, categoryId).`);
      continue;
    }
    if (participantMap.has(p.id)) {
      errors.push(`Duplikasi ID peserta "${p.id}" pada file backup.`);
    }
    if (!categoryIds.has(p.categoryId)) {
      errors.push(`Peserta "${p.name}" merujuk kategori "${p.categoryId}" yang tidak ada.`);
    }
    if (p.status !== PARTICIPANT_STATUS.PENDING && p.status !== PARTICIPANT_STATUS.DRAWN) {
      errors.push(`Status peserta "${p.name}" tidak valid ("${p.status}").`);
    }
    participantMap.set(p.id, p);
  }

  const drawnParticipantIds = new Set();
  const categorySeqKeys = new Set();

  for (let i = 0; i < data.drawResults.length; i += 1) {
    const dr = data.drawResults[i];
    if (
      !dr ||
      typeof dr !== 'object' ||
      !dr.id ||
      !dr.participantId ||
      !dr.categoryId ||
      !Number.isInteger(dr.sequenceNumber) ||
      dr.sequenceNumber < 1
    ) {
      errors.push(`Data hasil pengundian pada indeks ${i} tidak valid.`);
      continue;
    }

    const participant = participantMap.get(dr.participantId);
    if (!participant) {
      errors.push(`Hasil pengundian #${dr.sequenceNumber} merujuk peserta yang tidak ditemukan.`);
    } else {
      if (participant.categoryId !== dr.categoryId) {
        errors.push(
          `Inkonsistensi kategori antara peserta "${participant.name}" dan hasil pengundiannya.`
        );
      }
      if (participant.status !== PARTICIPANT_STATUS.DRAWN) {
        errors.push(
          `Peserta "${participant.name}" memiliki hasil undian aktif tetapi berstatus ${participant.status}.`
        );
      }
    }

    if (!categoryIds.has(dr.categoryId)) {
      errors.push(`Hasil pengundian merujuk kategori "${dr.categoryId}" yang tidak ditemukan.`);
    }

    if (drawnParticipantIds.has(dr.participantId)) {
      errors.push(`Peserta dengan ID "${dr.participantId}" memiliki lebih dari satu hasil aktif.`);
    }
    drawnParticipantIds.add(dr.participantId);

    const seqKey = `${dr.categoryId}::${dr.sequenceNumber}`;
    if (categorySeqKeys.has(seqKey)) {
      errors.push(
        `Nomor urut ganda #${dr.sequenceNumber} ditemukan pada kategori "${dr.categoryId}".`
      );
    }
    categorySeqKeys.add(seqKey);
  }

  for (const participant of participantMap.values()) {
    if (participant.status === PARTICIPANT_STATUS.DRAWN && !drawnParticipantIds.has(participant.id)) {
      errors.push(
        `Peserta "${participant.name}" berstatus DRAWN tetapi tidak memiliki entri di drawResults.`
      );
    }
  }

  if (data.kitabTopics !== undefined && !Array.isArray(data.kitabTopics)) {
    errors.push('Tabel "kitabTopics" harus berupa array.');
  }
  if (data.topicSelections !== undefined && !Array.isArray(data.topicSelections)) {
    errors.push('Tabel "topicSelections" harus berupa array.');
  }

  const topicIds = new Set();
  const categorySlotKeys = new Set();
  if (Array.isArray(data.kitabTopics)) {
    for (let i = 0; i < data.kitabTopics.length; i += 1) {
      const topic = data.kitabTopics[i];
      if (
        !topic ||
        typeof topic !== 'object' ||
        !topic.id ||
        !topic.categoryId ||
        !Number.isInteger(topic.slotNumber) ||
        topic.slotNumber < 1
      ) {
        errors.push(`Data Maqro kitab pada indeks ${i} tidak valid.`);
        continue;
      }
      if (!categoryIds.has(topic.categoryId)) {
        errors.push(
          `Maqro nomor ${topic.slotNumber} merujuk kategori "${topic.categoryId}" yang tidak ada.`
        );
      }
      if (
        topic.status !== undefined &&
        topic.status !== TOPIC_STATUS.CLOSED &&
        topic.status !== TOPIC_STATUS.OPENED
      ) {
        errors.push(`Status Maqro nomor ${topic.slotNumber} tidak valid ("${topic.status}").`);
      }
      if (topicIds.has(topic.id)) {
        errors.push(`Duplikasi ID Maqro "${topic.id}" pada file backup.`);
      }
      topicIds.add(topic.id);

      const slotKey = `${topic.categoryId}::${topic.slotNumber}`;
      if (categorySlotKeys.has(slotKey)) {
        errors.push(`Duplikasi nomor Maqro #${topic.slotNumber} pada kategori "${topic.categoryId}".`);
      }
      categorySlotKeys.add(slotKey);
    }
  }

  if (Array.isArray(data.topicSelections)) {
    for (let i = 0; i < data.topicSelections.length; i += 1) {
      const sel = data.topicSelections[i];
      if (
        !sel ||
        typeof sel !== 'object' ||
        !sel.id ||
        !sel.categoryId ||
        !sel.topicId ||
        !Number.isInteger(sel.slotNumber) ||
        sel.slotNumber < 1
      ) {
        errors.push(`Data riwayat pilihan Maqro pada indeks ${i} tidak valid.`);
        continue;
      }
      if (!categoryIds.has(sel.categoryId)) {
        errors.push(
          `Riwayat pilihan Maqro #${sel.slotNumber} merujuk kategori "${sel.categoryId}" yang tidak ada.`
        );
      }
      if (sel.participantId && !participantMap.has(sel.participantId)) {
        errors.push(
          `Riwayat pilihan Maqro #${sel.slotNumber} merujuk peserta "${sel.participantId}" yang tidak ditemukan.`
        );
      }
    }
  }

  if (
    data.settings !== undefined &&
    data.settings !== null &&
    (typeof data.settings !== 'object' || Array.isArray(data.settings))
  ) {
    errors.push('Field "settings" harus berupa objek atau null.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateMaqroTopicInput({ slotNumber, kitabName, fromFasal, toFasal, notes }) {
  const errors = {};
  const parsedSlot = Number(slotNumber);
  const normalizedKitab = normalizeText(kitabName);
  const normalizedFrom = normalizeMultilineText(fromFasal);
  const normalizedTo = normalizeMultilineText(toFasal);
  const normalizedNotes = normalizeMultilineText(notes);

  if (!Number.isInteger(parsedSlot) || parsedSlot < 1 || parsedSlot > 500) {
    errors.slotNumber = 'Nomor kartu Maqro harus berupa bilangan bulat antara 1 sampai 500.';
  }

  if (!normalizedKitab) {
    errors.kitabName = 'Nama kitab wajib diisi (contoh: Fathul Qorib).';
  } else if (normalizedKitab.length > 200) {
    errors.kitabName = 'Nama kitab maksimal 200 karakter.';
  }

  if (!normalizedFrom) {
    errors.fromFasal = 'Fasal awal wajib diisi (contoh: Fasal Syarat Wajib Sholat).';
  } else if (normalizedFrom.length > 1500) {
    errors.fromFasal = 'Fasal awal maksimal 1500 karakter.';
  }

  if (!normalizedTo) {
    errors.toFasal = 'Batas fasal akhir wajib diisi (contoh: Fasal Rukun Sholat).';
  } else if (normalizedTo.length > 1500) {
    errors.toFasal = 'Batas fasal akhir maksimal 1500 karakter.';
  }

  if (normalizedNotes.length > 1000) {
    errors.notes = 'Keterangan maksimal 1000 karakter.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      slotNumber: parsedSlot,
      kitabName: normalizedKitab,
      fromFasal: normalizedFrom,
      toFasal: normalizedTo,
      notes: normalizedNotes,
    },
  };
}
