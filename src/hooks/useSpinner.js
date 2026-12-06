import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import toast from 'react-hot-toast';
import db from '../database/db.js';
import { drawParticipant, getLatestDrawForCategory } from '../services/drawService.js';
import { playErrorSound, playTickSound, playWinFanfare } from '../services/soundService.js';
import { PARTICIPANT_STATUS } from '../utils/constants.js';
import { secureRandomInt } from '../utils/random.js';

const LAST_CATEGORY_STORAGE_KEY = 'panyeppen_spin_active_category_id';
export const PROJECTOR_CHANNEL_NAME = 'panyeppen_spin_stage';
export const PROJECTOR_STATE_STORAGE_KEY = 'panyeppen_spin_stage_state';

export function useSpinner(categories = [], settings = {}) {
  const [selectedCategoryId, setSelectedCategoryIdState] = useState(() => {
    try {
      return localStorage.getItem(LAST_CATEGORY_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [phase, setPhase] = useState('idle'); // 'idle' | 'spinning' | 'result' | 'error'
  const [errorMessage, setErrorMessage] = useState(null);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [wheelSnapshot, setWheelSnapshot] = useState(null);
  const [spinFreezeSnapshot, setSpinFreezeSnapshot] = useState(null);
  const [latestSpinResult, setLatestSpinResult] = useState(null);
  const [showWinnerModal, setShowWinnerModal] = useState(false);

  const committedResultRef = useRef(null);
  const animationTimerRef = useRef(null);
  const tickTimersRef = useRef([]);
  const currentRotationRef = useRef(0);

  // Sinkronkan kategori terpilih secara aman saat daftar kategori berubah
  useEffect(() => {
    if (categories.length === 0) {
      setSelectedCategoryIdState('');
      return;
    }
    const stillExists = categories.some((c) => c.id === selectedCategoryId);
    if (!stillExists) {
      const preferred =
        categories.find((c) => c.pendingCount > 0)?.id || categories[0]?.id || '';
      setSelectedCategoryIdState(preferred);
    }
  }, [categories, selectedCategoryId]);

  const setSelectedCategoryId = useCallback(
    (id) => {
      if (phase === 'spinning') return;
      setSelectedCategoryIdState(id);
      setErrorMessage(null);
      setShowWinnerModal(false);
      setLatestSpinResult(null);
      setPhase('idle');
      try {
        if (id) localStorage.setItem(LAST_CATEGORY_STORAGE_KEY, id);
      } catch {
        // Abaikan jika localStorage dibatasi
      }
    },
    [phase]
  );

  // Query live peserta pada kategori aktif
  const categoryParticipants = useLiveQuery(async () => {
    if (!selectedCategoryId) return [];
    return db.participants.where('categoryId').equals(selectedCategoryId).toArray();
  }, [selectedCategoryId]);

  const latestSavedFromDb = useLiveQuery(async () => {
    if (!selectedCategoryId) return null;
    return getLatestDrawForCategory(selectedCategoryId);
  }, [selectedCategoryId]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  const pendingParticipants = useMemo(() => {
    const list = (categoryParticipants || []).filter(
      (p) => p.status === PARTICIPANT_STATUS.PENDING
    );
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [categoryParticipants]);

  const drawnParticipants = useLiveQuery(async () => {
    if (!selectedCategoryId) return [];
    const [draws, parts] = await Promise.all([
      db.drawResults.where('categoryId').equals(selectedCategoryId).toArray(),
      db.participants.where('categoryId').equals(selectedCategoryId).toArray(),
    ]);
    const partMap = new Map(parts.map((p) => [p.id, p]));
    return draws
      .map((dr) => {
        const p = partMap.get(dr.participantId);
        return {
          ...dr,
          name: p?.name || '(Tidak diketahui)',
          institution: p?.institution || '-',
          registrationNumber: p?.registrationNumber || null,
        };
      })
      .sort((a, b) => b.sequenceNumber - a.sequenceNumber);
  }, [selectedCategoryId]);

  const clearTimers = useCallback(() => {
    if (animationTimerRef.current) {
      clearTimeout(animationTimerRef.current);
      animationTimerRef.current = null;
    }
    for (const t of tickTimersRef.current) {
      clearTimeout(t);
    }
    tickTimersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const finalizeSpinDisplay = useCallback(
    async ({ fromFallbackError = false } = {}) => {
      clearTimers();
      const committed = committedResultRef.current;
      committedResultRef.current = null;
      setWheelSnapshot(null);
      setSpinFreezeSnapshot(null);

      if (committed) {
        setLatestSpinResult({
          sequenceNumber: committed.drawResult.sequenceNumber,
          participantName: committed.participant.name,
          institution: committed.participant.institution,
          registrationNumber: committed.participant.registrationNumber,
          categoryName: committed.category.name,
          categoryCode: committed.category.code,
          drawnAt: committed.drawResult.drawnAt,
          drawnBy: committed.drawResult.drawnBy,
          remainingPendingCount: committed.remainingPendingCount,
        });
        setPhase('result');
        setShowWinnerModal(true);

        if (settings.soundEnabled) {
          playWinFanfare();
        }
        if (fromFallbackError) {
          toast.success(
            `Hasil tersimpan (#${committed.drawResult.sequenceNumber} - ${committed.participant.name}) dimuat dari database.`
          );
        }
      } else if (selectedCategoryId) {
        // Muat ulang hasil terakhir langsung dari IndexedDB
        const dbLatest = await getLatestDrawForCategory(selectedCategoryId);
        if (dbLatest) {
          setLatestSpinResult({
            sequenceNumber: dbLatest.sequenceNumber,
            participantName: dbLatest.participantName,
            institution: dbLatest.institution,
            registrationNumber: dbLatest.registrationNumber,
            categoryName: dbLatest.categoryName,
            categoryCode: dbLatest.categoryCode,
            drawnAt: dbLatest.drawnAt,
            drawnBy: dbLatest.drawnBy,
          });
        }
        setPhase('idle');
      } else {
        setPhase('idle');
      }
    },
    [clearTimers, selectedCategoryId, settings.soundEnabled]
  );

  const scheduleTicks = useCallback(
    (durationMs) => {
      if (!settings.soundEnabled) return;
      // Jadwalkan suara tick yang melambat secara eksponensial seiring roda berhenti
      const tickCount = Math.min(28, Math.max(12, Math.floor(durationMs / 160)));
      for (let i = 0; i < tickCount; i += 1) {
        const progress = i / tickCount;
        // Ease-in timing sehingga interval antar tick makin panjang menjelang akhir
        const delayMs = Math.round(durationMs * Math.pow(progress, 1.85));
        const timerId = setTimeout(() => {
          playTickSound();
        }, delayMs);
        tickTimersRef.current.push(timerId);
      }
    },
    [settings.soundEnabled]
  );

  const startSpin = useCallback(async () => {
    if (phase === 'spinning' || !selectedCategoryId) return;
    if (pendingParticipants.length === 0) {
      toast.error('Tidak ada peserta berstatus PENDING pada kategori ini.');
      return;
    }

    clearTimers();
    setErrorMessage(null);
    setShowWinnerModal(false);

    // Bekukan seluruh tampilan kandidat & hasil selama animasi berputar agar tidak membocorkan pemenang sebelum roda berhenti
    const snapshot = [...pendingParticipants];
    setSpinFreezeSnapshot({
      pending: snapshot,
      drawn: [...(drawnParticipants || [])],
      nextSequence: activeCategory?.nextSequenceNumber || ((drawnParticipants || []).length + 1),
    });
    setWheelSnapshot(snapshot);
    setPhase('spinning');

    let txResult;
    try {
      txResult = await drawParticipant(selectedCategoryId);
    } catch (err) {
      clearTimers();
      setWheelSnapshot(null);
      setSpinFreezeSnapshot(null);
      setPhase('error');
      const msg = err?.message || 'Terjadi kesalahan saat menyimpan hasil pengundian.';
      setErrorMessage(msg);
      if (settings.soundEnabled) playErrorSound();
      toast.error(msg);
      return;
    }

    if (!txResult || txResult.status === 'NO_CANDIDATES') {
      clearTimers();
      setWheelSnapshot(null);
      setSpinFreezeSnapshot(null);
      setPhase('idle');
      toast('Semua peserta pada kategori ini telah diundi.');
      return;
    }

    // Transaksi IndexedDB telah berhasil secara sah!
    committedResultRef.current = txResult;

    const selectedIndex = snapshot.findIndex((p) => p.id === txResult.participant.id);
    const totalSlices = snapshot.length;
    const sliceAngle = 360 / totalSlices;
    const targetIdx = selectedIndex >= 0 ? selectedIndex : 0;
    const sliceCenterDeg = targetIdx * sliceAngle + sliceAngle / 2;

    // Sedikit variasi visual posisi berhenti di dalam irisan pemenang (tetap aman di tengah irisan)
    const maxJitter = Math.max(0, Math.floor(sliceAngle * 0.22));
    const jitter = maxJitter > 1 ? secureRandomInt(maxJitter * 2) - maxJitter : 0;
    const desiredMod = (360 - sliceCenterDeg + jitter + 360) % 360;

    const prevRot = currentRotationRef.current;
    const currentMod = ((prevRot % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const extraTurns = 6 * 360;
    const nextRotation = prevRot + extraTurns + deltaMod;

    currentRotationRef.current = nextRotation;
    setRotationDeg(nextRotation);

    const durationMs = Math.max(1500, Number(settings.spinDurationMs) || 4500);
    scheduleTicks(durationMs);

    // Watchdog timer: memastikan hasil tetap tampil meski animasi terhenti atau tab diminimize
    animationTimerRef.current = setTimeout(() => {
      if (committedResultRef.current) {
        finalizeSpinDisplay();
      }
    }, durationMs + 450);
  }, [
    activeCategory?.nextSequenceNumber,
    clearTimers,
    drawnParticipants,
    finalizeSpinDisplay,
    pendingParticipants,
    phase,
    scheduleTicks,
    selectedCategoryId,
    settings.soundEnabled,
    settings.spinDurationMs,
  ]);

  const handleWheelAnimationComplete = useCallback(() => {
    if (phase === 'spinning' && committedResultRef.current) {
      finalizeSpinDisplay();
    }
  }, [finalizeSpinDisplay, phase]);

  const handleAnimationFailure = useCallback(() => {
    if (committedResultRef.current) {
      finalizeSpinDisplay({ fromFallbackError: true });
    } else {
      setWheelSnapshot(null);
      setSpinFreezeSnapshot(null);
      setPhase('idle');
    }
  }, [finalizeSpinDisplay]);

  const displayedCandidates = wheelSnapshot || pendingParticipants;
  const visiblePendingParticipants =
    phase === 'spinning' && spinFreezeSnapshot
      ? spinFreezeSnapshot.pending
      : pendingParticipants;
  const visibleDrawnParticipants =
    phase === 'spinning' && spinFreezeSnapshot
      ? spinFreezeSnapshot.drawn
      : drawnParticipants || [];
  const visibleNextSequence =
    phase === 'spinning' && spinFreezeSnapshot
      ? spinFreezeSnapshot.nextSequence
      : activeCategory?.nextSequenceNumber || 1;

  // Bersihkan tampilan hasil terakhir apabila hasil kategori baru saja direset ke 0
  useEffect(() => {
    if (
      drawnParticipants !== undefined &&
      drawnParticipants.length === 0 &&
      latestSpinResult !== null &&
      phase !== 'spinning'
    ) {
      setLatestSpinResult(null);
      setShowWinnerModal(false);
      setPhase('idle');
    }
  }, [drawnParticipants, latestSpinResult, phase]);

  const lastResultToShow = useMemo(() => {
    // Jangan tampilkan hasil sebelum roda spin benar-benar berhenti
    if (phase === 'spinning') return null;
    if (latestSpinResult) return latestSpinResult;
    if (latestSavedFromDb) {
      return {
        sequenceNumber: latestSavedFromDb.sequenceNumber,
        participantName: latestSavedFromDb.participantName,
        institution: latestSavedFromDb.institution,
        registrationNumber: latestSavedFromDb.registrationNumber,
        categoryName: latestSavedFromDb.categoryName,
        categoryCode: latestSavedFromDb.categoryCode,
        drawnAt: latestSavedFromDb.drawnAt,
        drawnBy: latestSavedFromDb.drawnBy,
      };
    }
    return null;
  }, [latestSavedFromDb, latestSpinResult, phase]);

  const isComplete =
    Boolean(activeCategory) &&
    activeCategory.totalParticipants > 0 &&
    pendingParticipants.length === 0 &&
    phase !== 'spinning';

  // Sinkronkan state panggung ke Layar Proyektor (BroadcastChannel + localStorage)
  useEffect(() => {
    const stagePayload = {
      type: 'STAGE_STATE',
      updatedAt: Date.now(),
      activeCategory: activeCategory
        ? {
            id: activeCategory.id,
            code: activeCategory.code,
            name: activeCategory.name,
            totalParticipants: activeCategory.totalParticipants,
          }
        : null,
      displayedCandidates: displayedCandidates.map((p) => ({
        id: p.id,
        name: p.name,
        institution: p.institution,
      })),
      pendingCount: visiblePendingParticipants.length,
      nextSequence: visibleNextSequence,
      rotationDeg,
      spinDurationMs: Math.max(1500, Number(settings.spinDurationMs) || 4500),
      isSpinning: phase === 'spinning',
      isComplete,
      lastResultToShow,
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
    displayedCandidates,
    isComplete,
    lastResultToShow,
    phase,
    rotationDeg,
    settings.spinDurationMs,
    visibleNextSequence,
    visiblePendingParticipants.length,
  ]);

  return {
    selectedCategoryId,
    setSelectedCategoryId,
    activeCategory,
    pendingParticipants: visiblePendingParticipants,
    drawnParticipants: visibleDrawnParticipants,
    visibleNextSequence,
    displayedCandidates,
    phase,
    isSpinning: phase === 'spinning',
    errorMessage,
    rotationDeg,
    spinDurationMs: Math.max(1500, Number(settings.spinDurationMs) || 4500),
    lastResultToShow,
    showWinnerModal,
    setShowWinnerModal,
    isComplete,
    startSpin,
    handleWheelAnimationComplete,
    handleAnimationFailure,
  };
}
