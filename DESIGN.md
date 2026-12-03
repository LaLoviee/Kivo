# Kivo Design Direction

## Identity & Mood
- **Product:** Kivo, studio latihan wawancara kerja berbasis suara dan teks dengan dukungan upload file CV (`.pdf`, `.docx`, `.txt`, `.md`), jobdesk custom, dan Scorecard 3 dimensi tanpa batas kuota sesi.
- **Visual Language:** Tactile Studio / Editorial Rehearsal Room. Gelap secara default untuk fokus ruang latihan audio, dengan opsi mode terang kertas editorial yang seimbang.
- **Identity Motif:** Garis kontrol arsitektural tegas (`1px`–`2px`) dipadukan dengan indeks urutan nyata (nomor pertanyaan `1/4`, nomor tahap setup) dan karakter Kivo sebagai pewawancara.

## Three Dials
- **Dial:** `ENERGY 2 / RHYTHM 3 / MOTION 1`
- **ENERGY 2:** Tampilan studio tegas dengan satu titik fokus utama di setiap layar dan kontras aksen tunggal yang terukur.
- **RHYTHM 3:** Komposisi antarbagian bervariasi secara nyata (hero asimetris, strip alur bernomor horisontal, stage pemilih format interaktif, dan blok specimen + privasi yang tidak seragam) alih-alih kartu bento atau grid berulang.
- **MOTION 1:** Transisi terfokus hanya pada interaksi pengguna (hover, active, focus, pergantian state berbicara/mendengarkan); tidak ada animasi loop tanpa henti saat diam.

## Color System (R-25, R-29)
- **Core Neutrals (Dark Default):**
  - Canvas `#0D0F12`, Card `#151920`, Recessed/Input `#1D232D`
  - Text Primary `#F3F4F6` (17.44:1), Text Secondary `#A9B2C0` (8.24:1 on card)
  - Structural Divider `#2A313D`, Control Border `#6E7889` (3.95:1 on card, 3.54:1 on input)
- **Core Neutrals (Light Editorial Paper):**
  - Canvas `#F6F5F1`, Card `#FFFFFF`, Recessed/Input `#ECEAE3`
  - Text Primary `#111418` (16.93:1), Text Secondary `#47505E` (8.15:1 on card)
  - Structural Divider `#D6D2C7`, Control Border `#747D8C` (4.15:1 on card, 3.45:1 on input)
- **Single Deliberate Accent:**
  - Signal Volt `#C4F82A` (with `#0D0F12` ink, 15.36:1) for primary CTAs, active selections, and key score/progress focal points.
  - High-contrast text accent in Light Mode: `#3B5B0B` (7.81:1 on `#FFFFFF`, 6.49:1 on `#ECEAE3`).
- **Semantic Status Only:** Error, Success, and Warning tokens adapt to both themes and always pair color with text/icon.

## Typography & Radius (R-06, R-11)
- **Display:** `Bricolage Grotesque` — karakter hangat namun tegas untuk judul utama.
- **Body & UI Labels:** `Plus Jakarta Sans` — keterbacaan tinggi untuk bahasa Indonesia dan Inggris pada transkrip serta formulir.
- **Monospace (`JetBrains Mono`):** Khusus data tabular/teknis nyata (timer `00:00`, skor angka, WPM, input kode undangan). Tidak digunakan untuk label prosa biasa.
- **Radius Hierarchy:** `6px` (`rounded-md`) untuk indikator kompak/tag data, `8px` (`rounded-lg`) untuk kontrol interaktif (tombol, input, tab), `12px` (`rounded-xl`) untuk panel utama.

## R-31 Written Decisions
- **Color:** Latar obsidian gelap default mengurangi silau saat latihan wawancara tatap layar, sedangkan kertas hangat `#F6F5F1` menjaga keterbacaan di mode terang; satu aksen Volt memusatkan mata ke aksi utama.
- **Layout:** Hero memisahkan input kode akses dari pratinjau pewawancara; bagian fitur menggunakan alur linear bernomor alih-alih bento mosaic agar narasi persiapan-sesi-evaluasi terbaca berurutan.
- **Typography:** Kombinasi grotesque + sans humanis memisahkan judul studio dari teks percakapan panjang, sementara monospace dibatasi ke angka metrik.
- **Spacing & Cards:** Skala padding menyempit terukur pada mobile (`p-4`/`py-8`) dan melebar di desktop (`p-6`/`py-12`) dengan batas antar-elemen menggunakan border 3:1 alih-alih bayangan mengambang.
- **Icons & Illustration:** Ikon hanya dipakai pada kontrol aksi (mikrofon, kirim, hapus, tema, menu) atau status bermakna; ilustrasi utama adalah karakter Kivo dengan warna yang menyatu ke sistem netral + Volt dan tanpa loop animasi saat diam.
