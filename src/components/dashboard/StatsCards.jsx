import React from 'react';
import { CheckCircle2, Clock, FolderKanban, Users } from 'lucide-react';

export default function StatsCards({ stats }) {
  const cards = [
    {
      label: 'Total Kategori',
      value: stats.totalCategories,
      helper: `${stats.completedCategories} kategori selesai`,
      icon: FolderKanban,
      tone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      label: 'Total Peserta',
      value: stats.totalParticipants,
      helper: 'Terdaftar pada semua kategori',
      icon: Users,
      tone: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    {
      label: 'Sudah Diundi',
      value: stats.drawnParticipants,
      helper: `${stats.overallProgress}% dari total peserta`,
      icon: CheckCircle2,
      tone: 'bg-gold-50 text-gold-700 border-gold-200',
    },
    {
      label: 'Belum Diundi',
      value: stats.pendingParticipants,
      helper: 'Siap menjadi kandidat Spin',
      icon: Clock,
      tone: 'bg-slate-100 text-slate-700 border-slate-200',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="card-surface bg-white border border-slate-200/80 rounded-2xl p-5 shadow-soft flex items-start justify-between gap-4"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {item.label}
                </p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
                  {item.value}
                </p>
                <p className="text-xs text-slate-500 mt-1">{item.helper}</p>
              </div>
              <div
                className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${item.tone}`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="card-surface bg-white border border-slate-200/80 rounded-2xl p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Progres Pengundian Keseluruhan
            </h3>
            <p className="text-xs text-slate-500">
              {stats.drawnParticipants} dari {stats.totalParticipants} peserta telah memperoleh nomor
              urut
            </p>
          </div>
          <span className="text-lg font-extrabold text-emerald-700 tabular-nums">
            {stats.overallProgress}%
          </span>
        </div>
        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-gold-500 rounded-full transition-all duration-500"
            style={{ width: `${stats.overallProgress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
