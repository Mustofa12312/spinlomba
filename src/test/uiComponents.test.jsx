import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App.jsx';
import { createCategory } from '../services/categoryService.js';
import { createParticipant } from '../services/participantService.js';
import { drawParticipant } from '../services/drawService.js';

describe('Panyeppen Spin — Pengujian Antarmuka React (UI & Navigasi)', () => {
  it('Menampilkan Dashboard kosong dengan panduan awal dan navigasi lengkap 8 menu PRD', async () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Database Lokal Masih Kosong/i)).toBeInTheDocument();
    });

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Kategori')).toBeInTheDocument();
    expect(screen.getByText('Peserta')).toBeInTheDocument();
    expect(screen.getByText('Spinner')).toBeInTheDocument();
    expect(screen.getByText('Hasil Pengundian')).toBeInTheDocument();
    expect(screen.getByText('Laporan')).toBeInTheDocument();
    expect(screen.getByText('Backup & Restore')).toBeInTheDocument();
    expect(screen.getByText('Pengaturan')).toBeInTheDocument();
  });

  it('Alur UI Spinner: kategori kosong menonaktifkan Spin (TC-11) & kategori berisi peserta siap Spin', async () => {
    const emptyCat = await createCategory({ code: 'KOSONG', name: 'Kategori Kosong' });
    const filledCat = await createCategory({ code: 'ISI', name: 'Kategori Berisi' });
    await createParticipant({
      name: 'Santri Panyeppen',
      institution: 'PP. Miftahul Ulum',
      categoryId: filledCat.id,
    });

    window.history.pushState({}, '', `/spinner?category=${emptyCat.id}`);
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Belum Memiliki Peserta/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /MULAI SPIN/i })).not.toBeInTheDocument();

    const user = userEvent.setup();
    const select = screen.getByLabelText(/Kategori Aktif/i);
    await user.selectOptions(select, filledCat.id);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /MULAI SPIN/i })).toBeEnabled();
    });
  });

  it('Alur UI Spinner: kategori selesai menampilkan status selesai & hasil tersimpan (TC-12 & TC-13)', async () => {
    const cat = await createCategory({ code: 'SELESAI', name: 'Cabang Selesai' });
    await createParticipant({
      name: 'Ahmad Kholil',
      institution: 'PP. Panyeppen',
      categoryId: cat.id,
    });
    await drawParticipant(cat.id);

    window.history.pushState({}, '', `/spinner?category=${cat.id}`);
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Seluruh Peserta Kategori Cabang Selesai Telah Diundi/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Hasil Terakhir Tersimpan/i)).toBeInTheDocument();
    expect(screen.getAllByText('Ahmad Kholil').length).toBeGreaterThanOrEqual(1);
  });
});
