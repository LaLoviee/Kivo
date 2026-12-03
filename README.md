# Kivo

Studio latihan wawancara kerja berbasis web dengan dukungan suara dan teks, upload file CV (`.pdf`, `.docx`, `.txt`, `.md`), jobdesk preset atau custom, serta Scorecard 3 dimensi tanpa batas kuota sesi.

## Fitur Utama

- **Akses Undangan Unlimited**: Login dengan kode undangan (cookie `httpOnly` per perangkat) tanpa pembatasan jumlah sesi latihan.
- **Upload File CV**: Ekstraksi teks otomatis dari file `.pdf`, `.docx`, `.txt`, dan `.md` (maks. 5 MB) melalui `POST /api/sessions/parse-cv`, disertai penyamaran email dan nomor telepon sebelum disimpan terenkripsi (`AES-256-GCM`).
- **Jobdesk Preset & Custom**: Mendukung posisi preset (*Software Engineer*, *Product Manager*, *Data Analyst*, *UI/UX Designer*, *Business Development*) maupun posisi custom dan deskripsi pekerjaan opsional.
- **4 Format Wawancara**: *HR Behavioral*, *Technical / Role*, *Case Study*, dan *Startup Pitching* dengan pilihan durasi ringkas (4 soal) atau standar (6 soal), bahasa Indonesia atau Inggris.
- **Mode Suara & Teks**: Rekam suara menggunakan Web Speech API + MediaRecorder (dengan fallback teks kapan saja di tengah sesi), serta TTS ElevenLabs atau fallback suara browser (`SpeechSynthesis`).
- **Scorecard 3 Dimensi & Kontrol Privasi**: Evaluasi *Isi jawaban*, *Gaya bicara* (WPM dan filler), serta *Kesesuaian CV/JD*, dilengkapi penghapusan sesi permanen pada halaman `/privasi`.

## Struktur Proyek (Single Workspace)

```text
Kivo/
├── index.html                  # Entry HTML Vite
├── package.json                # Dependencies & scripts gabungan frontend + backend
├── vite.config.ts              # Konfigurasi Vite (proxy /api -> :4000, build -> dist/client)
├── tsconfig.json               # TypeScript frontend (src/client)
├── tsconfig.server.json        # TypeScript backend (src/server & scripts -> dist/server)
├── .env.example                # Contoh variabel environment gabungan
├── schema.sql                  # Skema tabel & bucket Supabase
├── DESIGN.md                   # Arah desain, palet warna, tipografi, dan aturan visual
├── PRD.md                      # Dokumen spesifikasi produk awal
├── scripts/
│   ├── dev.mjs                 # Runner development server + client bersamaan
│   └── seed-invite.ts          # Pembuat kode undangan baru ke Supabase
└── src/
    ├── client/                 # Frontend React + Tailwind CSS v4
    │   ├── api/client.ts
    │   ├── components/
    │   ├── context/
    │   ├── hooks/
    │   └── pages/
    └── server/                 # Backend Express + TypeScript
        ├── config/
        ├── middleware/
        ├── routes/
        ├── services/
        └── utils/
```

## Prasyarat

- Node.js 20+ (direkomendasikan v22+)
- Proyek Supabase (PostgreSQL + Storage bucket privat `interview-audio`)
- API Key LLM (`OPENROUTER_API_KEY` atau `GEMINI_API_KEY`)
- Opsional: `ELEVENLABS_API_KEY` (jika `MOCK_ELEVENLABS=true`, suara memakai TTS bawaan browser)

## Setup & Instalasi

1. **Instal seluruh dependency dari folder root:**

   ```bash
   npm install
   ```

2. **Siapkan database Supabase:**

   Jalankan isi file [`schema.sql`](./schema.sql) di Supabase SQL Editor.

3. **Konfigurasi environment:**

   Salin `.env.example` menjadi `.env` lalu isi kunci rahasia dan kredensial Anda:

   ```bash
   cp .env.example .env
   ```

   Pastikan `COOKIE_SECRET`, `INVITE_CODE_PEPPER` (minimal 16 karakter), `CV_ENCRYPTION_KEY` (tepat 64 karakter hex / 32 byte), `SUPABASE_URL`, dan `SUPABASE_SERVICE_ROLE_KEY` terisi valid.

4. **Buat kode undangan pertama:**

   ```bash
   npm run seed:invite -- --label="Dev Testing" --devices=2 --days=14
   ```

## Menjalankan Aplikasi

- **Mode Development** (menjalankan Express API di `:4000` dan Vite HMR di `:5173` dengan proxy `/api`):

  ```bash
  npm run dev
  ```

  Buka `http://localhost:5173`.

- **Build & Production** (build client ke `dist/client` dan server ke `dist/server`, lalu disajikan dari satu server Express di port `PORT` / `4000`):

  ```bash
  npm run build
  npm start
  ```

- **Typecheck saja:**

  ```bash
  npm run typecheck
  ```

## Endpoint API Utama

- `GET /api/health` - Status server, provider LLM, dan mode TTS.
- `POST /api/auth/verify-code` - Verifikasi kode undangan dan terbitkan cookie `kivo_device`.
- `POST /api/auth/consent` - Simpan persetujuan pemrosesan data dan mikrofon.
- `GET /api/auth/me` - Cek status autentikasi, akses unlimited, dan persetujuan perangkat.
- `POST /api/sessions/parse-cv` - Ekstrak teks dari file CV (`.pdf`, `.docx`, `.txt`, `.md`).
- `POST /api/sessions` - Buat sesi wawancara baru.
- `GET /api/sessions` & `GET /api/sessions/:id` - Daftar dan detail sesi wawancara.
- `DELETE /api/sessions/:id` - Hapus permanen sesi, audio storage, CV/JD, dan Scorecard.
- `POST /api/interview/:id/start` - Mulai wawancara dan hasilkan pertanyaan pertama.
- `POST /api/interview/:id/turn` - Kirim jawaban kandidat (teks/audio) dan ambil respons pewawancara berikutnya.
- `POST /api/interview/:id/finish` - Susun Scorecard akhir sesi.
