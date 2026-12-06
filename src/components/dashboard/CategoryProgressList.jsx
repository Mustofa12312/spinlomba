import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Disc3, FolderPlus } from 'lucide-react';
import Card from '../ui/Card.jsx';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';

export default function CategoryProgressList({ categories }) {
  const navigate = useNavigate();

  return (
    <Card
      title="Progres Per Kategori"
      subtitle="Pengundian dipisahkan dan diberi nomor urut mandiri per kategori"
      action={
        <Button
          size="xs"
          variant="secondary"
          icon={FolderPlus}
          onClick={() => navigate('/categories')}
        >
          Kelola Kategori
        </Button>
      }
    >
      {categories.length === 0 ? (
        <EmptyState
          title="Belum ada kategori lomba"
          description="Mulai dengan membuat kategori lomba (contoh: Fathul Qorib, Fathul Mu'in, Alfiyah) lalu tambahkan atau impor data peserta."
          action={
            <Button onClick={() => navigate('/categories')} icon={FolderPlus}>
              Buat Kategori Pertama
            </Button>
          }
        />
      ) : (
        <div className="space-y-3.5">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-white transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge tone="emerald">{cat.code}</Badge>
                  <h4 className="font-semibold text-slate-900 truncate">{cat.name}</h4>
                  {cat.isComplete && (
                    <Badge tone="gold">
                      <CheckCircle2 className="w-3 h-3" /> Selesai
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    {cat.drawnCount}/{cat.totalParticipants} diundi ({cat.progressPercent}%)
                  </span>
                  <Button
                    size="xs"
                    variant={cat.pendingCount > 0 ? 'primary' : 'secondary'}
                    icon={Disc3}
                    onClick={() => navigate(`/spinner?category=${cat.id}`)}
                  >
                    {cat.pendingCount > 0 ? 'Spin' : 'Lihat'}
                  </Button>
                </div>
              </div>

              <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    cat.isComplete ? 'bg-gold-500' : 'bg-emerald-600'
                  }`}
                  style={{ width: `${cat.progressPercent}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-xs text-slate-500">
                <span>Belum diundi: {cat.pendingCount} peserta</span>
                <span>Nomor urut berikutnya: #{cat.nextSequenceNumber}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
