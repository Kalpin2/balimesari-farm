---
trigger: always_on
description: Alur kerja Git & perintah cepat (push sekarang, sudah merge, lanjut) untuk proyek Bali Mesari Farm.
---

# Aturan Alur Kerja Git — Bali Mesari Farm

Patuhi perintah singkat berikut secara konsisten di proyek ini:

## 1. Perintah: "push sekarang"
- Stage **hanya** file kode dan dokumentasi task yang relevan (JANGAN ikutkan `.agents/`, `.env`, `design-new/`, atau file sementara).
- Commit dengan pesan **Conventional Commits** yang rapi sesuai task (mis. `feat(admin): H07 kelola tiket (UI prototipe)`).
- Jalankan `git push -u origin <branch-aktif>`.
- **Jangan** melakukan merge ke `main`; tampilkan konfirmasi/link push dan tunggu user melakukan merge PR di GitHub.

## 2. Perintah: "sudah merge" (tanpa kata "lanjut")
- Jalankan `git checkout main && git pull origin main`.
- Hapus branch lokal yang sudah ter-merge (`git branch -d <branch-lama>`).
- Baca `PROGRESS.md`, laporkan **1 rekomendasi task prioritas berikutnya** beserta alasan singkatnya, lalu tunggu konfirmasi user.

## 3. Perintah: "lanjut" (atau "sudah merge, lanjut")
- Jika masih berada di branch task lama, jalankan `git checkout main && git pull origin main` dan hapus branch lokal lama (`git branch -d <branch-lama>`).
- Baca `PROGRESS.md`, ambil **1 task prioritas berikutnya**, buat branch baru dari `main` sesuai daftar penamaan branch di `design-new/ui-ref/RULES.md`, dan langsung eksekusi hingga `npm.cmd run build` serta seluruh uji SSR hijau.
- **Berhenti sebelum commit/push**, laporkan ringkasan hasil, dan tunggu perintah **"push sekarang"**.
