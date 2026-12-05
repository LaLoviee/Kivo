# Kivo Design Direction — 2D Pixel LEGO Studio

## Identity & Mood
- **Product:** Kivo, studio latihan wawancara kerja berbasis suara dan teks dengan dukungan upload file CV (`.pdf`, `.docx`, `.txt`, `.md`), jobdesk custom, dan Scorecard 3 dimensi tanpa batas kuota sesi.
- **Visual Language:** **2D Pixel Art / LEGO Brick Studio**. Seluruh antarmuka tersusun seperti kepingan *pixel brick* 2D: sudut tajam `0px`, tepi *pixel bevel* (sorot atas/kiri + bayangan bawah/kanan), tekstur stud LEGO berpola piksel khusus pada `.studio-stage` (panggung maskot/audio) dan `.brick-stud-bar` (rel stud atas panel fokus utama), bayangan langkah piksel keras (`5px 5px 0px` untuk panel fokus, `3px–4px` untuk tombol interaktif, `0px` untuk panel pendukung `.studio-surface`), dan ikon piksel 16×16 (`shapeRendering="crispEdges"`).
- **Identity Motif:** Kepingan *pixel brick* bersusun dengan barisan stud LEGO di bagian atas panel utama, indikator nomor soal dan timer bergaya skor arkade piksel, serta maskot rubah piksel 2D bergaya minifig.

## Three Dials
- **Dial:** `ENERGY 3 / RHYTHM 3 / MOTION 1`
- **ENERGY 3:** Karakter visual piksel LEGO yang sangat khas, bertekstur nyata di setiap permukaan, dan satu fokus aksi utama per layar.
- **RHYTHM 3:** Komposisi tiap bagian bervariasi (hero asimetris dengan panggung baseplate piksel, grid kemampuan bertingkat, tab format interaktif, serta blok Scorecard dan privasi yang berbeda proporsi).
- **MOTION 1:** Gerakan mikro klik *brick snap* (`translate(3px, 3px)` saat ditekan) dan transisi state aktif (berbicara/mendengarkan) saja; tidak ada animasi loop terus-menerus saat diam.

## Color System (R-25, R-29)
- **Core Neutrals (Dark Default — Night Baseplate):**
  - Canvas `#111319` (baseplate gelap bertekstur stud piksel), Card `#1B1F29`, Recessed/Input `#252B38`
  - Text Primary `#F4F6FA` (>15:1), Text Secondary `#B2BAC9` (>8:1)
  - Pixel Brick Border `#4A546B` (>3:1), Hard Pixel Shadow `#07080C`
- **Core Neutrals (Light Mode — Sand Baseplate):**
  - Canvas `#F3EDE0` (baseplate krem hangat bertekstur stud piksel), Card `#FFFFFF`, Recessed/Input `#E5DEC9`
  - Text Primary `#14161D` (>16:1), Text Secondary `#474E5E` (>7.5:1)
  - Pixel Brick Border `#14161D`, Hard Pixel Shadow `#14161D`
- **Deliberate Accent (R-29):**
  - **Signal Volt (`#C4F82A`)** dengan tinta `#14161D` (>14:1) untuk tombol aksi utama, pilihan aktif, dan sorotan skor.
  - High-contrast text accent di Light Mode: `#2E5500` (>7:1 di atas putih/krem).
  - **Semantic / Destructive Brick (`#FF5E5B`)** dengan tinta `#14161D` (>6:1) khusus untuk kontrol henti/hapus/rekam dan status error.

## Typography & Radius (R-06, R-11)
- **Display:** `Pixelify Sans` — karakter piksel 2D yang ekspresif sekaligus sangat terbaca untuk judul berbahasa Indonesia.
- **Body & Transcript:** `Plus Jakarta Sans` — keterbacaan optimal untuk kalimat panjang, formulir, dan transkrip wawancara.
- **Pixel Mono (`Silkscreen`):** Khusus angka skor, timer `00:00`, WPM, dan label kode arkade agar serasi dengan grid piksel.
- **Radius & Shape Hierarchy:** Sudut `0px` (`rounded-none`) menjaga identitas grid piksel 2D LEGO; diferensiasi hierarki dibentuk lewat tipe permukaan: panel fokus utama memakai `.studio-card` (`border 3px` + `.brick-stud-bar` + bayangan `5px`), panel pendukung memakai `.studio-surface` (`border 2px` datar tanpa bayangan mengambang), dan tombol CTA utama memakai `border 2px` + bevel `3px` + bayangan `4px`.

## R-31 Written Decisions
- **Color:** Baseplate gelap default menjaga fokus ruang latihan audio, sementara baseplate krem terang menyediakan kontras tinggi di siang hari; Signal Volt dikunci sebagai satu aksen utama agar hierarki aksi tetap tajam.
- **Layout:** Hero memisahkan gerbang kode akses dari panggung maskot piksel; setiap bagian landing dan halaman aplikasi disusun mengikuti alur kerja persiapan -> ruang wawancara -> evaluasi tanpa pola template berulang.
- **Typography:** `Pixelify Sans` + `Silkscreen` membangun identitas piksel 2D, sedangkan `Plus Jakarta Sans` menjaga kenyamanan baca pada transkrip dan saran jawaban panjang.
- **Texture & Shadows:** Pola stud baseplate SVG piksel 2D + bevel 2px atas/bawah + bayangan piksel keras menggantikan sudut membulat dan bayangan kabur generik.
- **Icons & Illustration:** Seluruh ikon kontrol dibuat khusus sebagai grid piksel 16×16 (`PixelIcons.tsx`) dan maskot `MascotAnimal` dibangun dari blok piksel 2D bergaya LEGO agar 100% selaras.
