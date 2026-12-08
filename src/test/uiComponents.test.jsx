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
    expect(screen.getByText('Maqro Kitab')).toBeInTheDocument();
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

  it('Alur UI Maqro Kitab (1–30): Buat 30 slot, atur Dari–Sampai Fasal, lalu buka kartu di panggung', async () => {
    const cat = await createCategory({ code: 'MQK', name: 'Qiroatul Kitab' });
    await createParticipant({
      name: 'Ahmad Maqro',
      institution: 'PP. Panyeppen',
      categoryId: cat.id,
    });
    await drawParticipant(cat.id);

    const user = userEvent.setup();
    window.history.pushState({}, '', '/maqro');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Buat Slot 1–30 Otomatis/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Buat Slot 1–30 Otomatis/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Buka Maqro nomor 1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Buka Maqro nomor 30' })).toBeInTheDocument();
    });

    // Pindah ke tab Kelola Fasal 1-30 dan ubah slot #7
    await user.click(screen.getByRole('button', { name: /Kelola Fasal 1–30/i }));
    const row7 = await waitFor(() => screen.getByText('#7').closest('tr'));
    await user.click(within(row7).getByRole('button', { name: /Ubah/i }));

    const editDialog = screen.getByRole('dialog');
    await user.type(within(editDialog).getByLabelText(/Nama Kitab/i), 'Fathul Qorib');
    await user.type(
      within(editDialog).getByLabelText(/Dari Fasal/i),
      'Fasal Syarat Wajib Sholat'
    );
    await user.type(within(editDialog).getByLabelText(/Sampai Fasal/i), 'Fasal Rukun Sholat');
    await user.click(within(editDialog).getByRole('button', { name: /Simpan Materi Fasal/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByText('Fasal Syarat Wajib Sholat')).toBeInTheDocument();
    });

    // Kembali ke Papan Pilihan & buka kartu #7 sebagai peserta tampil
    await user.click(screen.getByRole('button', { name: /Papan Pilihan \(Panggung\)/i }));
    const selectParticipant = screen.getByLabelText(/Peserta Tampil Saat Ini/i);
    const participantOption = within(selectParticipant).getByText(/#1 · Ahmad Maqro/i);
    await user.selectOptions(selectParticipant, participantOption.value);

    await user.click(screen.getByRole('button', { name: 'Buka Maqro nomor 7' }));

    const revealDialog = await waitFor(() => screen.getByRole('dialog'));
    expect(within(revealDialog).getByText('Fathul Qorib')).toBeInTheDocument();
    expect(within(revealDialog).getByText('Fasal Syarat Wajib Sholat')).toBeInTheDocument();
    expect(within(revealDialog).getByText('Fasal Rukun Sholat')).toBeInTheDocument();
    expect(within(revealDialog).getByText(/Ahmad Maqro/i)).toBeInTheDocument();

    // Tutup modal dan pastikan kartu #7 terkunci permanen (disabled & tidak bisa dibuka lagi)
    await user.click(within(revealDialog).getByRole('button', { name: /Tutup & Kembali ke Papan/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const lockedCard7 = screen.getByRole('button', {
      name: 'Maqro nomor 7 sudah dibuka dan terkunci',
    });
    expect(lockedCard7).toBeDisabled();
    await user.click(lockedCard7);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Uji tombol Reset per 1 kartu di tab Kelola Fasal 1-30 membuka kunci kartu #7 kembali
    await user.click(screen.getByRole('button', { name: /Kelola Fasal 1–30/i }));
    const lockedRow7 = await waitFor(() => screen.getByText('#7').closest('tr'));
    await user.click(within(lockedRow7).getByRole('button', { name: /^Reset$/i }));
    const resetDialog = screen.getByRole('dialog');
    await user.click(within(resetDialog).getByRole('button', { name: /Salah klik nomor kartu/i }));
    await user.type(within(resetDialog).getByPlaceholderText('RESET'), 'RESET');
    await user.click(within(resetDialog).getByRole('button', { name: /Reset Kartu #7/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /Papan Pilihan \(Panggung\)/i }));
    const unlockedCard7 = await waitFor(() =>
      screen.getByRole('button', { name: 'Buka Maqro nomor 7' })
    );
    expect(unlockedCard7).not.toBeDisabled();
  });

  it('Halaman Pengaturan menyediakan Reset ke Default dan Zona Reset Simulasi', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/settings');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Pengaturan Aplikasi' })).toBeInTheDocument();
    });

    const eventNameInput = screen.getByLabelText(/Nama Acara/i);
    await user.clear(eventNameInput);
    await user.type(eventNameInput, 'Acara Uji Coba Sementara');
    await user.click(screen.getByRole('button', { name: /Simpan Pengaturan Umum/i }));

    await waitFor(() => {
      expect(screen.getByText(/Pengaturan aplikasi berhasil disimpan secara lokal/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Reset ke Default/i }));
    const confirmDialog = screen.getByRole('dialog');
    await user.click(within(confirmDialog).getByRole('button', { name: /Ya, Reset Pengaturan/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Nama Acara/i)).toHaveValue('Musabaqoh Qiroatul Kitab');
    });
    expect(screen.getByRole('heading', { name: /Zona Reset Simulasi & Panggung/i })).toBeInTheDocument();
  });

  it('Maqro Teks Arab otomatis RTL & Nama Kitab Seragam terisi otomatis di nomor berikutnya', async () => {
    await createCategory({ code: 'ARB', name: 'Musabaqoh Qiroatul Kitab' });
    const user = userEvent.setup();
    window.history.pushState({}, '', '/maqro');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Buat Slot 1–30 Otomatis/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /Buat Slot 1–30 Otomatis/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Buka Maqro nomor 30' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Kelola Fasal 1–30/i }));
    const row1 = await waitFor(() => screen.getByText('#1').closest('tr'));
    await user.click(within(row1).getByRole('button', { name: /Ubah/i }));

    const dialog1 = screen.getByRole('dialog');
    const kitabInput = within(dialog1).getByLabelText(/Nama Kitab/i);
    const fromInput = within(dialog1).getByLabelText(/Dari Fasal/i);
    const toInput = within(dialog1).getByLabelText(/Sampai Fasal/i);

    await user.type(kitabInput, 'فتح القريب');
    await user.type(fromInput, 'رابعها : (مسح بعض رأسه) (و)');
    await user.type(toInput, 'فصل في سنن الوضوء');

    expect(kitabInput).toHaveAttribute('dir', 'rtl');
    expect(fromInput).toHaveAttribute('dir', 'rtl');
    expect(toInput).toHaveAttribute('dir', 'rtl');
    expect(within(dialog1).getByText(/Pratinjau Tampilan Teks Arab/i)).toBeInTheDocument();

    // Centang otomatis isi ke slot kosong seharusnya aktif, simpan #1 -> slot #2 ikut terisi Nama Kitab
    await user.click(within(dialog1).getByRole('button', { name: /Simpan Materi Fasal/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const row2 = screen.getByText('#2').closest('tr');
    expect(within(row2).getByText('فتح القريب')).toBeInTheDocument();
  });
});
