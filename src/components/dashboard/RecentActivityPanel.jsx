import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, History } from 'lucide-react';
import Card from '../ui/Card.jsx';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { formatDateTime, formatRelativeTime } from '../../utils/date.js';

export default function RecentActivityPanel({ recentDraws, recentLogs, dateFormat }) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <Card
        title="Hasil Pengundian Terbaru"
        subtitle="Urutan peserta yang baru saja diundi"
        action={
          <Button size="xs" variant="ghost" onClick={() => navigate('/results')}>
            Semua Hasil
          </Button>
        }
      >
        {recentDraws.length === 0 ? (
          <EmptyState
            icon={Award}
            title="Belum ada hasil pengundian"
            description="Setelah panitia menjalankan Spinner, hasil pengundian akan langsung tampil di sini."
            className="py-8"
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {recentDraws.map((item) => (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-900 text-gold-300 font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm">
                  #{item.sequenceNumber}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.participantName}
                    </p>
                    <Badge tone="emerald">{item.categoryCode}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {item.institution} · {formatDateTime(item.drawnAt, dateFormat)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card
        title="Aktivitas Sistem Terbaru"
        subtitle="Catatan audit lokal aktivitas panitia"
        action={
          <Button size="xs" variant="ghost" onClick={() => navigate('/reports?tab=audit')}>
            Log Lengkap
          </Button>
        }
      >
        {recentLogs.length === 0 ? (
          <EmptyState
            icon={History}
            title="Belum ada aktivitas tercatat"
            description="Semua penambahan data, impor Excel, pengundian, dan koreksi akan tercatat otomatis."
            className="py-8"
          />
        ) : (
          <div className="space-y-3">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex items-start gap-2.5 text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-slate-700 font-medium leading-snug">{log.description}</p>
                  <p className="text-slate-400 mt-0.5">{formatRelativeTime(log.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
