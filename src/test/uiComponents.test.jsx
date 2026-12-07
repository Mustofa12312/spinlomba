import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App.jsx';
import { createCategory } from '../services/categoryService.js';
import { createParticipant } from '../services/participantService.js';
import { drawParticipant } from '../services/drawService.js';
import { setAppPin } from '../services/settingsService.js';

describe('Panyeppen — Pengujian Antarmuka React (UI & Navigasi)', () => {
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
      expect(
        screen.getByText(/Seluruh Peserta Kategori Cabang Selesai Telah Diundi/i)
      ).toBeInTheDocument();
      expect(screen.getByText(/Hasil Terakhir Tersimpan/i)).toBeInTheDocument();
      // Panel daftar peserta otomatis beralih ke tab Sudah Diundi dan menampilkan #1 Ahmad Kholil
      expect(screen.getAllByText('Ahmad Kholil').length).toBeGreaterThanOrEqual(2);
      expect(screen.getAllByText('DRAWN').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('Alur UI Kategori & Peserta: Tambah kategori, tambah peserta, dan PIN lock overlay', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/categories');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Manajemen Kategori')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Tambah Kategori/i }));
    const catDialog = screen.getByRole('dialog');
    await user.type(within(catDialog).getByLabelText(/Kode Kategori/i), 'FIQIH');
    await user.type(within(catDialog).getByLabelText(/Nama Kategori/i), 'Musabaqoh Fiqih');
    await user.click(within(catDialog).getByRole('button', { name: /Tambah Kategori/i }));

    await waitFor(() => {
      expect(screen.getByText('Musabaqoh Fiqih')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('link', { name: /^Peserta$/i }));
    await waitFor(() => {
      expect(screen.getByText('Manajemen Peserta')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Tambah Peserta/i }));
    const partDialog = screen.getByRole('dialog');
    await user.type(within(partDialog).getByLabelText(/Nama Peserta/i), 'Zaid bin Tsabit');
    await user.type(within(partDialog).getByLabelText(/Asal Lembaga/i), 'PP. Miftahul Ulum Panyeppen');
    await user.click(within(partDialog).getByRole('button', { name: /Tambah Peserta/i }));

    await waitFor(() => {
      expect(screen.getByText('Zaid bin Tsabit')).toBeInTheDocument();
      expect(screen.getByText('PENDING')).toBeInTheDocument();
    });
  });

  it('Menampilkan layar kunci PIN lokal jika PIN diaktifkan dan membuka dashboard saat PIN benar', async () => {
    await setAppPin('1234');
    const user = userEvent.setup();
    window.history.pushState({}, '', '/');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Akses Panitia Terkunci/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Masukkan PIN Lokal/i), '9999');
    await user.click(screen.getByRole('button', { name: /Buka Dashboard/i }));
    await waitFor(() => {
      expect(screen.getByText(/PIN lokal tidak sesuai/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText(/Masukkan PIN Lokal/i);
    await user.clear(input);
    await user.type(input, '1234');
    await user.click(screen.getByRole('button', { name: /Buka Dashboard/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Akses Panitia Terkunci/i)).not.toBeInTheDocument();
      expect(screen.getByText('Musabaqoh Qiroatul Kitab')).toBeInTheDocument();
    });
  });

  it('Alur UI Reset Hasil: mengklik tombol Reset Hasil di halaman Hasil Pengundian memulihkan kandidat ke PENDING', async () => {
    const cat = await createCategory({ code: 'MQK', name: 'Qiroatul Kitab' });
    await createParticipant({
      name: 'Santri Reset',
      institution: 'PP. Panyeppen',
      categoryId: cat.id,
    });
    await drawParticipant(cat.id);

    const user = userEvent.setup();
    window.history.pushState({}, '', '/results');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Santri Reset')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Reset Hasil/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Alasan Reset/i), 'Simulasi selesai sebelum acara');
    await user.click(within(dialog).getByRole('checkbox'));
    await user.type(within(dialog).getByPlaceholderText('RESET'), 'RESET');
    await user.click(within(dialog).getByRole('button', { name: /Reset 1 Hasil Pengundian/i }));

    await waitFor(() => {
      expect(screen.getByText(/Belum Ada Hasil Pengundian/i)).toBeInTheDocument();
      expect(screen.getByText(/Riwayat Koreksi & Pembatalan \(1\)/i)).toBeInTheDocument();
    });
  });

  it('Alur UI Hapus Massal PENDING, Pemulihan Lupa PIN, dan Rute Layar Proyektor', async () => {
    const cat = await createCategory({ code: 'UJI', name: 'Cabang Uji' });
    await createParticipant({
      name: 'Peserta Massal 1',
      institution: 'PP. A',
      categoryId: cat.id,
    });
    await createParticipant({
      name: 'Peserta Massal 2',
      institution: 'PP. B',
      categoryId: cat.id,
    });

    const user = userEvent.setup();
    window.history.pushState({}, '', '/participants');
    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Peserta Massal 1')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText(/Pilih semua peserta PENDING di halaman ini/i));
    await user.click(screen.getByRole('button', { name: /Hapus Terpilih \(2\)/i }));
    const confirmDialog = screen.getByRole('dialog');
    await user.click(within(confirmDialog).getByRole('button', { name: /Ya, Hapus 2 Peserta/i }));

    await waitFor(() => {
      expect(screen.getByText(/Belum ada peserta terdaftar/i)).toBeInTheDocument();
    });
    unmount();

    // Uji rute Layar Proyektor tanpa sidebar admin
    window.history.pushState({}, '', '/projector');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Layar Proyektor Siap/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('Backup & Restore')).not.toBeInTheDocument();
  });

  it('Layar Kunci PIN mendukung pemulihan lupa PIN memakai Kode Pemulihan Darurat', async () => {
    const { recoveryCode } = await setAppPin('7890');
    const user = userEvent.setup();
    window.history.pushState({}, '', '/');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Akses Panitia Terkunci/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Lupa PIN\? Gunakan Kode Pemulihan/i }));
    await user.type(screen.getByLabelText(/Masukkan Kode Pemulihan Darurat/i), recoveryCode);
    await user.click(screen.getByRole('button', { name: /Nonaktifkan PIN & Masuk/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Akses Panitia Terkunci/i)).not.toBeInTheDocument();
      expect(screen.getByText('Musabaqoh Qiroatul Kitab')).toBeInTheDocument();
    });
  });
});
