import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import toast from 'react-hot-toast';
import db from '../database/db.js';
import {
  applyKitabNameToCategory,
  bulkImportMaqroTopics,
  generateMaqroSlots,
  openMaqroSlot,
  resetMaqroBoard,
  resetSingleMaqroSlot,
  shuffleMaqroContents,
  upsertMaqroTopic,
} from '../services/maqroService.js';
import { playErrorSound, playTickSound, playWinFanfare } from '../services/soundService.js';
import { TOPIC_STATUS } from '../utils/constants.js';
import { PROJECTOR_CHANNEL_NAME, PROJECTOR_STATE_STORAGE_KEY } from './useSpinner.js';

const LAST_CATEGORY_STORAGE_KEY = 'panyeppen_spin_active_category_id';
const EMPTY_LIST = [];

export function useMaqro(categories = [], settings = {}) {
  const [selectedCategoryId, setSelectedCategoryIdState] = useState(() => {
    try {
      return localStorage.getItem(LAST_CATEGORY_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [selectedParticipantId, setSelectedParticipantId] = useState('');
  const [revealingResult, setRevealingResult] = useState(null);
  const [showRevealModal, setShowRevealModal] = useState(false);
  const [isOpeningSlot, setIsOpeningSlot] = useState(false);

  useEffect(() => {
    if (categories.length === 0) {
      setSelectedCategoryIdState('');
      return;
    }
    const stillExists = categories.some((c) => c.id === selectedCategoryId);
    if (!stillExists) {
      setSelectedCategoryIdState(categories[0]?.id || '');
    }
  }, [categories, selectedCategoryId]);

  const setSelectedCategoryId = useCallback((id) => {
    setSelectedCategoryIdState(id);
    setSelectedParticipantId('');
    setRevealingResult(null);
    setShowRevealModal(false);
    try {
      if (id) localStorage.setItem(LAST_CATEGORY_STORAGE_KEY, id);
    } catch {
      // Abaikan jika localStorage dibatasi
    }
  }, []);

  const topicsQuery = useLiveQuery(async () => {
    if (!selectedCategoryId) return EMPTY_LIST;
    const rows = await db.kitabTopics.where('categoryId').equals(selectedCategoryId).toArray();
    return rows.sort((a, b) => a.slotNumber - b.slotNumber);
  }, [selectedCategoryId]);

  const selectionsQuery = useLiveQuery(async () => {
    if (!selectedCategoryId) return EMPTY_LIST;
    const rows = await db.topicSelections.where('categoryId').equals(selectedCategoryId).toArray();
    return rows.sort((a, b) => (b.selectedAt || '').localeCompare(a.selectedAt || ''));
  }, [selectedCategoryId]);

  const participantsQuery = useLiveQuery(async () => {
    if (!selectedCategoryId) return EMPTY_LIST;
    return db.participants.where('categoryId').equals(selectedCategoryId).toArray();
  }, [selectedCategoryId]);

  const drawResultsQuery = useLiveQuery(async () => {
    if (!selectedCategoryId) return EMPTY_LIST;
    return db.drawResults.where('categoryId').equals(selectedCategoryId).toArray();
  }, [selectedCategoryId]);

  const topics = topicsQuery ?? EMPTY_LIST;
  const selections = selectionsQuery ?? EMPTY_LIST;
  const participants = participantsQuery ?? EMPTY_LIST;
  const drawResults = drawResultsQuery ?? EMPTY_LIST;

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  // Urutkan peserta kategori untuk dropdown panggung: yang sudah dapat Nomor Urut Undian didahulukan (#1..#N)
  const stageParticipants = useMemo(() => {
    const drawByParticipant = new Map(drawResults.map((dr) => [dr.participantId, dr]));
    const pickedIds = new Set(selections.filter((s) => s.participantId).map((s) => s.participantId));

    return participants
      .map((p) => {
        const dr = drawByParticipant.get(p.id);
        return {
          ...p,
          sequenceNumber: dr?.sequenceNumber || null,
          hasPickedMaqro: pickedIds.has(p.id),
        };
      })
      .sort((a, b) => {
        if (a.sequenceNumber !== null && b.sequenceNumber !== null) {
          return a.sequenceNumber - b.sequenceNumber;
        }
        if (a.sequenceNumber !== null) return -1;
        if (b.sequenceNumber !== null) return 1;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [drawResults, participants, selections]);

  const selectedParticipant = useMemo(
    () => stageParticipants.find((p) => p.id === selectedParticipantId) || null,
    [stageParticipants, selectedParticipantId]
  );

  const stats = useMemo(() => {
    const total = topics.length;
    const opened = topics.filter((t) => t.status === TOPIC_STATUS.OPENED).length;
    const closed = total - opened;
    const configured = topics.filter((t) => Boolean(t.kitabName && t.fromFasal && t.toFasal)).length;
    return { total, opened, closed, configured };
  }, [topics]);

  const defaultCategoryKitab = useMemo(() => {
    const freq = new Map();
    for (const t of topics) {
      const k = String(t.kitabName || '').trim();
      if (!k) continue;
      freq.set(k, (freq.get(k) || 0) + 1);
    }
    let bestKitab = '';
    let bestCount = 0;
    for (const [kitab, count] of freq.entries()) {
      if (count > bestCount) {
        bestCount = count;
        bestKitab = kitab;
      }
    }
    return bestKitab;
  }, [topics]);

  const applyKitabToCategory = useCallback(
    async ({ kitabName, onlyEmpty = false }) => {
      const res = await applyKitabNameToCategory({
        categoryId: selectedCategoryId,
        kitabName,
        onlyEmpty,
      });
      toast.success(
        res.updatedCount > 0
          ? `Nama kitab "${kitabName}" diterapkan ke ${res.updatedCount} slot.`
          : 'Semua slot tertutup sudah menggunakan nama kitab tersebut.'
      );
      return res;
    },
    [selectedCategoryId]
  );

  const generateSlots = useCallback(
    async (options = {}) => {
      const res = await generateMaqroSlots(selectedCategoryId, options);
      toast.success(
        res.createdCount > 0
          ? `${res.createdCount} slot Maqro (total ${res.totalCount}) siap dikelola.`
          : `Seluruh ${res.totalCount} slot Maqro sudah tersedia.`
      );
      return res;
    },
    [selectedCategoryId]
  );

  const saveTopic = useCallback(
    async (payload) => {
      const saved = await upsertMaqroTopic({
        ...payload,
        categoryId: selectedCategoryId,
      });
      toast.success(`Maqro #${saved.slotNumber} — ${saved.kitabName} berhasil disimpan.`);
      return saved;
    },
    [selectedCategoryId]
  );

  const importTopics = useCallback(
    async (validRows) => {
      const res = await bulkImportMaqroTopics(selectedCategoryId, validRows);
      toast.success(`${res.totalImported} materi Maqro berhasil diimpor.`);
      return res;
    },
    [selectedCategoryId]
  );

  const shuffleTopics = useCallback(async () => {
    if (settings?.soundEnabled) {
      playTickSound();
    }
    const updated = await shuffleMaqroContents(selectedCategoryId);
    toast.success(`Isi ${updated.length} nomor Maqro berhasil diacak secara acak kriptografis.`);
    return updated;
  }, [selectedCategoryId, settings?.soundEnabled]);

  const openSlot = useCallback(
    async (topic) => {
      if (!topic || isOpeningSlot) return null;
      if (topic.status === TOPIC_STATUS.OPENED) {
        if (settings?.soundEnabled) playErrorSound();
        toast.error(`Nomor #${topic.slotNumber} sudah dibuka dan tidak bisa dibuka lagi.`);
        return null;
      }

      setIsOpeningSlot(true);
      try {
        if (settings?.soundEnabled) {
          playTickSound();
        }
        const res = await openMaqroSlot({
          topicId: topic.id,
          participantId: selectedParticipantId || null,
          operatorName: settings?.operatorName || 'Admin Panitia',
        });

        setRevealingResult(res);
        setShowRevealModal(true);

        if (settings?.soundEnabled) {
          setTimeout(() => playWinFanfare(), 160);
        }

        // Kosongkan pilihan peserta aktif setelah dia selesai membuka 1 nomor (untuk peserta berikutnya)
        if (selectedParticipantId) {
          setSelectedParticipantId('');
        }
        return res;
      } catch (err) {
        if (settings?.soundEnabled) playErrorSound();
        toast.error(err.message || 'Gagal membuka nomor Maqro.');
        throw err;
      } finally {
        setIsOpeningSlot(false);
      }
    },
    [
      isOpeningSlot,
      selectedParticipantId,
      settings?.operatorName,
      settings?.soundEnabled,
    ]
  );

  const resetBoard = useCallback(
    async ({ reason, clearSelections = false }) => {
      const res = await resetMaqroBoard({
        categoryId: selectedCategoryId,
        reason,
        clearSelections,
      });
      setRevealingResult(null);
      setShowRevealModal(false);
      toast.success(
        `Papan Maqro direset: ${res.resetSlotsCount} nomor ditutup kembali (${res.totalSlots} total slot tetap tersimpan).`
      );
      return res;
    },
    [selectedCategoryId]
  );

  const resetSingleSlot = useCallback(async ({ topicId, reason }) => {
    const updated = await resetSingleMaqroSlot({ topicId, reason });
    setRevealingResult((prev) => (prev?.topic?.id === topicId ? null : prev));
    toast.success(`Maqro #${updated.slotNumber} berhasil direset dan dapat dipilih kembali.`);
    return updated;
  }, []);

  const lastRevealedDisplay = useMemo(() => {
    if (revealingResult) {
      return {
        slotNumber: revealingResult.topic.slotNumber,
        kitabName: revealingResult.topic.kitabName,
        fromFasal: revealingResult.topic.fromFasal,
        toFasal: revealingResult.topic.toFasal,
        notes: revealingResult.topic.notes,
        participantName: revealingResult.participant?.name || null,
        participantInstitution: revealingResult.participant?.institution || null,
        sequenceNumber: revealingResult.drawResult?.sequenceNumber || null,
        selectedAt: revealingResult.selection.selectedAt,
      };
    }
    const latestActive = selections.find((s) => !s.cancelledAt);
    if (latestActive) {
      return {
        slotNumber: latestActive.slotNumber,
        kitabName: latestActive.kitabName,
        fromFasal: latestActive.fromFasal,
        toFasal: latestActive.toFasal,
        notes: latestActive.notes,
        participantName: latestActive.participantName,
        participantInstitution: latestActive.participantInstitution,
        sequenceNumber: latestActive.drawSequenceNumber,
        selectedAt: latestActive.selectedAt,
      };
    }
    return null;
  }, [revealingResult, selections]);

  // Sinkronkan papan Maqro ke Layar Proyektor (BroadcastChannel + localStorage)
  useEffect(() => {
    const stagePayload = {
      type: 'STAGE_STATE',
      stageType: 'MAQRO',
      updatedAt: Date.now(),
      activeCategory: activeCategory
        ? {
            id: activeCategory.id,
            code: activeCategory.code,
            name: activeCategory.name,
            totalParticipants: activeCategory.totalParticipants,
          }
        : null,
      lockAfterOpen: true,
      maqroStats: stats,
      maqroTopics: topics.map((t) => ({
        id: t.id,
        slotNumber: t.slotNumber,
        status: t.status,
        hasContent: Boolean(t.kitabName && t.fromFasal && t.toFasal),
        kitabName: t.status === TOPIC_STATUS.OPENED ? t.kitabName : '',
        fromFasal: t.status === TOPIC_STATUS.OPENED ? t.fromFasal : '',
        toFasal: t.status === TOPIC_STATUS.OPENED ? t.toFasal : '',
      })),
      selectedParticipant: selectedParticipant
        ? {
            id: selectedParticipant.id,
            name: selectedParticipant.name,
            institution: selectedParticipant.institution,
            sequenceNumber: selectedParticipant.sequenceNumber,
          }
        : null,
      lastRevealed: lastRevealedDisplay,
      isRevealingModal: showRevealModal,
    };

    try {
      localStorage.setItem(PROJECTOR_STATE_STORAGE_KEY, JSON.stringify(stagePayload));
    } catch {
      // Abaikan jika localStorage dibatasi
    }

    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(PROJECTOR_CHANNEL_NAME);
      channel.postMessage(stagePayload);
      channel.onmessage = (event) => {
        if (event.data?.type === 'REQUEST_SYNC') {
          channel.postMessage(stagePayload);
        }
      };
    }

    return () => {
      if (channel) channel.close();
    };
  }, [
    activeCategory,
    lastRevealedDisplay,
    selectedParticipant,
    showRevealModal,
    stats,
    topics,
  ]);

  return {
    selectedCategoryId,
    setSelectedCategoryId,
    activeCategory,
    topics,
    selections,
    participants,
    stageParticipants,
    selectedParticipantId,
    setSelectedParticipantId,
    selectedParticipant,
    stats,
    defaultCategoryKitab,
    revealingResult,
    setRevealingResult,
    showRevealModal,
    setShowRevealModal,
    lastRevealedDisplay,
    isOpeningSlot,
    generateSlots,
    saveTopic,
    applyKitabToCategory,
    importTopics,
    shuffleTopics,
    openSlot,
    resetBoard,
    resetSingleSlot,
  };
}
