# Plan Implementasi Background `public/bc.avif` — Light, Dark, Semua Halaman & Semua Perangkat

## 1. Ringkasan

Menjadikan `public/bc.avif` sebagai **background utama aplikasi di seluruh halaman**:

- Halaman publik: `/`, `/data-pekerjaan`
- Halaman login: `/login`
- Halaman aplikasi: `/dashboard`, `/pekerjaan`, `/pekerjaan/baru`, `/pekerjaan/[id]`, `/pekerjaan/[id]/edit`, `/pekerjaan/[id]/ajukan`, `/pengajuan`, `/pengajuan/[id]`, `/notifikasi`, `/admin/users`, `/admin/pengaturan`
- State khusus: loading, 404, error/offline/maintenance, global-error, access denied

Foto yang sama dipakai untuk **tema terang dan gelap**. Perbedaan suasana diatur lewat lapisan overlay, opasitas, filter warna, dan shadow berbasis CSS variable — bukan mengganti gambar. Dengan begitu:

- Tidak ada flash/kedip gambar saat ganti tema atau pindah halaman.
- Tidak ada JavaScript tambahan untuk menghitung tema background.
- Background tetap diam saat konten di-scroll.
- Tampilan tetap terbaca dan profesional di mobile, tablet, laptop, desktop, dan ultrawide.

**Aset saat ini:** `public/bc.avif`, ukuran 750×500 px (rasio 3:2), ±30 KB. Foto konstruksi dengan dua pekerja, tower crane, dan langit jingga–biru. Komposisi subjek utama ada di kiri-tengah, crane diagonal ke kanan.

---

## 2. Kondisi Kode Saat Ini

Temuan penting sebelum implementasi:

| Area | File | Kondisi | Dampak |
|---|---|---|---|
| Root layout | `src/app/layout.tsx` | `ThemeProvider` memakai `attribute="class"`, `defaultTheme="light"`, `enableSystem` | Tema dikontrol class `.dark` di `<html>`; CSS cukup mengikuti `.dark` |
| Tema | `src/app/globals.css` | Token warna light/dark sudah ada, belum ada token background/shadow khusus | Perlu tambahan token `--site-bg-*`, `--elevation-*`, `--glass-*` |
| App shell | `src/components/layout/app-shell-client.tsx` | `SidebarInset` memakai `bg-background` | Menutupi background global; harus dibuat transparan |
| Sidebar | `src/components/ui/sidebar.tsx`, `app-sidebar.tsx` | `sidebar-inner` memakai `bg-sidebar` solid | Perlu versi glass/transparan untuk desktop |
| Topbar | `src/components/layout/topbar.tsx` | `bg-background/95 backdrop-blur` | Sudah semi transparan; tinggal diselaraskan + shadow |
| Public shell | `src/components/public/public-shell.tsx` | `bg-muted/30` | Menutupi background; hapus/ganti transparan |
| Public navbar | `src/components/public/public-navbar.tsx` | `bg-background/95 backdrop-blur` | Diselaraskan dengan token glass + shadow |
| Login | `src/app/(auth)/login/page.tsx` | `bg-muted/60` | Ganti transparan, card jadi panel glass/elevated |
| Loader | `src/components/ui/animated-loader-1.tsx` | `bg-muted/60` full screen | Ganti transparan untuk full screen |
| Status/error | `src/components/shared/system-status-view.tsx` | `bg-muted/50` | Full screen transparan; card tetap solid + shadow |
| 404 | `src/components/ui/error-404-page.tsx` | `bg-background` + SVG langit penuh | Perlu di-restyle agar memakai background global dan tetap terbaca |
| Global error | `src/app/global-error.tsx` | Tidak memakai root layout | Perlu memasang background + bootstrap tema sendiri |
| Card | `src/components/ui/card.tsx` | `bg-card ring-1` tanpa shadow | Tambahkan shadow token agar konsisten |
| Print | `src/app/globals.css` | `@media print` sudah memaksa body putih | Tambahkan aturan sembunyikan `.site-bg` |

Catatan kerja: saat plan ini dibuat, `src/components/public/public-pekerjaan-view.tsx` sudah dimodifikasi dan `public/bc.avif` belum ter-track git. **Jangan revert/perdampingan file tersebut**; implementasi background sebaiknya di branch terpisah dan tidak mengubah logika tabel publik.

---

## 3. Prinsip Desain

1. **Foto terasa, konten tetap juara** — foto tidak boleh mengganggu keterbacaan. Area teks berat memakai card solid/semi-solid; foto terlihat di sela konten, header, sidebar, dan halaman login.
2. **Light = terang, lembut, hangat** — foto diberi wash putih gading, kontras diturunkan, bayangan tipis dan luas.
3. **Dark = dalam, tenang, premium** — overlay navy-charcoal, foto diredupkan dan sedikit didinginkan, bayangan lebih dalam tetapi tidak pekat, tetap ada aksen hangat dari foto.
4. **Satu background layer global** — dipasang sekali di root layout, bukan per halaman.
5. **Tanpa animasi berlebihan** — tidak ada parallax, tidak ada zoom bergerak, tidak ada `background-attachment: fixed` (bermasalah di iOS). Gunakan layer `position: fixed`.
6. **Progresif dan aman** — tetap terbaca jika `backdrop-filter` tidak didukung, saat print, forced-colors, atau reduced-motion.
7. **Mobile-first** — di layar sempit foto di-crop ke area pekerja + crane, overlay lebih kuat, dan semua chrome mobile (drawer, sheet, dialog) tetap solid.

---

## 4. Arsitektur Layer

Urutan layer di dalam `<body>`:

```text
<body>                                   background transparan
  <ThemeProvider>
    <SiteBackground />                   fixed inset-0, z-0, pointer-events-none
      ├─ <Image />                       foto bc.avif, object-cover
      ├─ .site-bg__scrim                 gradient wash light/dark
      └─ .site-bg__vignette              radial shadow + inset shadow
    <div class="relative z-10 ...">      konten aplikasi
      <NetworkStatusBanner />
      {children}                         public / auth / app shell
      <Toaster />
    </div>
  </ThemeProvider>
</body>
```

Prinsip stacking:

- Background memakai `z-0` dan konten `relative z-10`. **Jangan memakai `-z-10`** karena berisiko tertutup background `body`/`html`.
- Sheet, dialog, popover, dropdown tetap dirender lewat portal di atas konten (z-50) — tidak terpengaruh layer background.
- `SiteBackground` adalah Server Component, tidak perlu `"use client"`.
- Gambar dekoratif: `alt=""`, `aria-hidden="true"`, `tabIndex={-1}`, `draggable={false}`.

### 4.1 Root layout (`src/app/layout.tsx`)

Perubahan inti:

```tsx
<body className="min-h-full bg-transparent font-sans">
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
    <TooltipProvider delay={150}>
      <SiteBackground />
      <div className="relative z-10 flex min-h-svh flex-col">
        <NetworkStatusBanner />
        {children}
        <Toaster richColors position="top-right" />
      </div>
    </TooltipProvider>
  </ThemeProvider>
</body>
```

- `html` diberi `background-color: var(--canvas)` agar area overscroll iOS/Android tidak putih di dark mode.
- `body` transparan; warna dasar hanya fallback di `html`.
- `defaultTheme="light"` dipertahankan sesuai perilaku sekarang. Opsi `system` sebagai default bisa dipertimbangkan terpisah, tetapi bukan bagian wajib plan ini.

### 4.2 Komponen baru: `src/components/layout/site-background.tsx`

```tsx
import Image from "next/image";

export function SiteBackground() {
  return (
    <div className="site-bg" aria-hidden="true">
      <Image
        src="/bc.avif"
        alt=""
        fill
        preload
        fetchPriority="high"
        sizes="100vw"
        draggable={false}
        className="site-bg__image"
      />
      <div className="site-bg__scrim" />
      <div className="site-bg__vignette" />
    </div>
  );
}
```

Catatan Next.js 16: gunakan `preload` (bukan `priority` yang sudah deprecated) dan `fetchPriority="high"`.

Alternatif jika nanti ingin kontrol kualitas lebih ketat: ganti `<Image>` dengan `<picture>` + varian AVIF yang di-generate dari `bc.avif` (640/1280/1920/2560) memakai Sharp. Untuk tahap awal, `<Image>` cukup karena sumber hanya 750×500 dan ukurannya ±30 KB.

### 4.3 CSS inti (`src/app/globals.css`)

```css
.site-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
  background-color: var(--canvas);
}

.site-bg__image {
  object-fit: cover;
  object-position: var(--site-bg-position);
  transform: scale(var(--site-bg-scale));
  transform-origin: center;
  filter: var(--site-bg-filter);
  opacity: var(--site-bg-opacity);
  will-change: auto;
  transition: opacity 240ms ease, filter 240ms ease;
}

.site-bg__scrim {
  position: absolute;
  inset: 0;
  background: var(--site-bg-scrim);
}

.site-bg__vignette {
  position: absolute;
  inset: 0;
  background: var(--site-bg-vignette);
  box-shadow: inset 0 0 140px 28px var(--site-bg-inset);
}
```

Catatan:

- `transform: scale()` + `overflow: hidden` mencegah tepi blur/scale terlihat.
- Transisi hanya pada opacity/filter; `next-themes` `disableTransitionOnChange` akan menonaktifkannya saat ganti tema.
- Tambahkan `@media (prefers-reduced-motion: reduce) { .site-bg__image { transition: none; } }`.

---

## 5. Token Warna Light & Dark

Semua nilai berikut adalah **titik awal** dan disempurnakan lewat QA visual. Fokus utama: foto tetap terlihat (efektif ±8–20% setelah overlay) tanpa mengorbankan kontras teks.

### 5.1 Light theme (`:root`)

| Token | Nilai awal | Fungsi |
|---|---|---|
| `--canvas` | `#f3f5f9` | Warna dasar di balik foto |
| `--site-bg-opacity` | `0.65` | Kepekatan foto |
| `--site-bg-filter` | `brightness(1.1) saturate(0.82) contrast(0.92)` | Melembutkan foto agar tidak "berteriak" |
| `--site-bg-scrim` | `linear-gradient(180deg, rgb(248 250 252 / 0.86) 0%, rgb(248 250 252 / 0.76) 42%, rgb(241 245 249 / 0.88) 100%)` | Wash putih; teks gelap tetap terbaca |
| `--site-bg-vignette` | `radial-gradient(120% 85% at 50% 0%, transparent 38%, rgb(15 23 42 / 0.12) 100%)` | Vignette lembut |
| `--site-bg-inset` | `rgb(15 23 42 / 0.16)` | Inner shadow bingkai layar |
| `--site-bg-position` | `50% 42%` | Fokus crop desktop |
| `--site-bg-scale` | `1.02` | Menutup tepi saat scale/blur |

### 5.2 Dark theme (`.dark`)

| Token | Nilai awal | Fungsi |
|---|---|---|
| `--canvas` | `#070c16` | Dasar navy gelap |
| `--site-bg-opacity` | `0.55` | Foto lebih redup |
| `--site-bg-filter` | `brightness(0.6) saturate(0.9) contrast(1.05)` | Meredupkan, mempertahankan aksen jingga |
| `--site-bg-scrim` | `linear-gradient(180deg, rgb(7 11 20 / 0.76) 0%, rgb(7 11 20 / 0.64) 45%, rgb(7 11 20 / 0.86) 100%)` | Overlay navy-charcoal |
| `--site-bg-vignette` | `radial-gradient(120% 85% at 50% 0%, transparent 30%, rgb(0 0 0 / 0.48) 100%)` | Vignette lebih dalam |
| `--site-bg-inset` | `rgb(0 0 0 / 0.55)` | Inner shadow kuat |

Opsional setelah QA: selaraskan token netral dark yang ada (`--background`, `--card`, `--popover`, `--border`, `--sidebar`) ke arah blue-slate (mis. `--background: #0b1220`, `--card: #141c2c`, `--border: #2b364b`). Ini membuat foto dan UI lebih menyatu, tetapi menyentuh seluruh tampilan sehingga harus diuji regresi kontras badge/alert. **Plan inti tidak bergantung pada perubahan ini.**

### 5.3 Token glass & elevation

Definisikan di `:root` dan `.dark`:

```css
:root {
  --glass-chrome: rgb(255 255 255 / 0.72);
  --glass-sidebar: rgb(249 250 251 / 0.84);
  --glass-card: rgb(255 255 255 / 0.92);

  --elevation-card: 0 1px 2px rgb(15 23 42 / 0.05), 0 10px 30px -12px rgb(15 23 42 / 0.18);
  --elevation-panel: 0 1px 2px rgb(15 23 42 / 0.06), 0 24px 64px -24px rgb(15 23 42 / 0.28);
  --elevation-bar: 0 1px 0 rgb(255 255 255 / 0.6) inset, 0 8px 24px -18px rgb(15 23 42 / 0.28);
  --elevation-sidebar: 8px 0 32px -16px rgb(15 23 42 / 0.2);
}

.dark {
  --glass-chrome: rgb(10 15 26 / 0.68);
  --glass-sidebar: rgb(11 17 29 / 0.78);
  --glass-card: rgb(22 29 43 / 0.9);

  --elevation-card: 0 1px 2px rgb(0 0 0 / 0.35), 0 16px 40px -16px rgb(0 0 0 / 0.55);
  --elevation-panel: 0 1px 0 rgb(255 255 255 / 0.04) inset, 0 28px 72px -24px rgb(0 0 0 / 0.72);
  --elevation-bar: 0 1px 0 rgb(255 255 255 / 0.06) inset, 0 10px 30px -18px rgb(0 0 0 / 0.6);
  --elevation-sidebar: 12px 0 40px -18px rgb(0 0 0 / 0.65);
}

@theme inline {
  --shadow-card: var(--elevation-card);
  --shadow-panel: var(--elevation-panel);
  --shadow-bar: var(--elevation-bar);
  --shadow-sidebar: var(--elevation-sidebar);
}
```

Dengan mapping `@theme inline`, class Tailwind `shadow-card`, `shadow-panel`, `shadow-bar`, `shadow-sidebar` bisa dipakai langsung.

---

## 6. Responsif & Art Direction

Karena sumber hanya 750×500, jangan mengandalkan ketajaman berlebih. Di layar besar, kesan soft dibuat intentional dengan blur sangat tipis; overlay dan shadow menyatukan foto dengan UI.

| Breakpoint | `object-position` | Scale / blur | Opacity light / dark | Overlay |
|---|---|---|---|---|
| Mobile `< 640px` (portrait) | `34% 48%` — fokus pekerja kiri + crane | `1.04` / `0` | `0.5` / `0.45` | Scrim +0.06–0.08 lebih pekat |
| Mobile landscape / tinggi ≤ 520px | `50% 42%` | `1.04` / `0` | `0.5` / `0.45` | Scrim lebih pekat |
| Tablet `640–1023px` | `42% 46%` | `1.03` / `0` | `0.56` / `0.48` | Scrim sedang |
| Laptop `1024–1535px` | `50% 42%` | `1.02` / `0` | `0.65` / `0.55` | Nilai dasar |
| Desktop `1536–2199px` | `50% 42%` | `1.06` / `1.5px` | `0.65` / `0.55` | Vignette sedikit lebih kuat |
| Ultrawide `≥ 2200px` | `46% 44%` | `1.08` / `2.5px` | `0.6` / `0.52` | Vignette lebih kuat |

Implementasi: override custom property di media query, misalnya:

```css
@media (max-width: 639px) {
  :root {
    --site-bg-position: 34% 48%;
    --site-bg-scale: 1.04;
    --site-bg-opacity: 0.5;
    --site-bg-scrim: linear-gradient(180deg, rgb(248 250 252 / 0.92) 0%, rgb(248 250 252 / 0.84) 45%, rgb(241 245 249 / 0.93) 100%);
  }
  .dark {
    --site-bg-opacity: 0.45;
    --site-bg-scrim: linear-gradient(180deg, rgb(7 11 20 / 0.82) 0%, rgb(7 11 20 / 0.72) 45%, rgb(7 11 20 / 0.9) 100%);
  }
}
```

Perilaku per shell:

- **Mobile app**: sidebar berupa drawer kanan solid (`bg-sidebar`), overlay sheet menggelap; background terlihat di halaman di belakangnya. Topbar glass dengan blur.
- **Tablet 768–1023**: sidebar otomatis collapse ke ikon (logika yang sudah ada di `app-shell-client.tsx` dipertahankan). Karena sidebar jadi sempit, foto lebih banyak terlihat.
- **Desktop**: sidebar kiri glass + shadow, topbar sticky glass + shadow, konten transparan dengan card solid/elevated.
- **Public**: navbar glass, konten langsung di atas background; card dan tabel tetap solid.
- **Login**: card di tengah sebagai panel elevate/glass; top bar (kembali + toggle tema) memakai teks yang tetap kontras.

---

## 7. Perubahan Per File / Komponen

### 7.1 Fondasi

| File | Perubahan |
|---|---|
| `src/components/layout/site-background.tsx` **(baru)** | Server component background global |
| `src/app/layout.tsx` | Pasang `<SiteBackground />`, wrapper konten `relative z-10 min-h-svh`, body transparan |
| `src/app/globals.css` | Token `--site-bg-*`, `--glass-*`, `--elevation-*`; style `.site-bg*`; media query responsif; `prefers-reduced-motion`; `forced-colors`; print; `html` canvas |
| `src/components/ui/card.tsx` | Tambahkan `shadow-card` pada class dasar card; biarkan `bg-card` tetap solid |

### 7.2 App shell

| File | Perubahan |
|---|---|
| `src/components/layout/app-shell-client.tsx` | `SidebarInset` diberi `bg-transparent` (menimpa `bg-background` default); wrapper `SidebarProvider` transparan; `main` tetap tanpa background |
| `src/components/layout/app-sidebar.tsx` | Tambah class penanda `app-sidebar`; terapkan glass + `shadow-sidebar` pada sidebar desktop; drawer mobile tetap solid |
| `src/components/ui/sidebar.tsx` | Tambahkan prop opsional `innerClassName` **atau** atur lewat CSS `.app-sidebar [data-sidebar="sidebar"]` untuk background glass. Hindari mengubah perilaku collapse/rail |
| `src/components/layout/topbar.tsx` | Ganti background menjadi `bg-[var(--glass-chrome)] backdrop-blur-xl backdrop-saturate-150 border-border/60 shadow-bar`; fallback solid jika `backdrop-filter` tidak didukung |

Contoh aturan CSS sidebar (jika tidak menambah prop):

```css
@media (min-width: 768px) {
  .app-sidebar [data-sidebar="sidebar"] {
    background-color: var(--glass-sidebar);
    -webkit-backdrop-filter: blur(20px) saturate(1.25);
    backdrop-filter: blur(20px) saturate(1.25);
  }
}
```

### 7.3 Halaman publik

| File | Perubahan |
|---|---|
| `src/components/public/public-shell.tsx` | Hapus `bg-muted/30`; ganti `bg-transparent` |
| `src/components/public/public-navbar.tsx` | Token glass + `shadow-bar`; drawer mobile tetap solid |
| `src/components/public/public-page-content.tsx` | Teks "Diperbarui …" dibungkus chip `rounded-full bg-background/70 px-2.5 py-1 backdrop-blur-md` atau pastikan overlay cukup terang di area tersebut |
| `src/components/public/public-page-skeleton.tsx` | Tidak perlu perubahan besar; pastikan skeleton tidak memakai wrapper full-screen solid |

### 7.4 Auth

| File | Perubahan |
|---|---|
| `src/app/(auth)/login/page.tsx` | Hapus `bg-muted/60`; card login memakai `bg-card/92 backdrop-blur-md shadow-panel`; tombol kembali/toggle tema diberi latar chip tipis agar terbaca di atas foto |

### 7.5 State khusus

| File | Perubahan |
|---|---|
| `src/components/ui/animated-loader-1.tsx` | Full screen: `bg-transparent` (atau `bg-background/35 backdrop-blur-[2px]`); non-fullscreen: tetap semi-transparan; grid loader dipertahankan |
| `src/components/shared/system-status-view.tsx` | Full screen: `bg-transparent`; non-fullscreen: `bg-background/45 backdrop-blur-sm`; card memakai shadow |
| `src/components/ui/error-404-page.tsx` | Hapus `bg-background` dan SVG langit full-screen; tampilkan konten di panel/overlay gelap semi-transparan (`bg-slate-950/65 backdrop-blur-md`) di atas background global agar teks putih dan tombol tetap kontras |
| `src/app/global-error.tsx` | Render `<SiteBackground />` di dalam `<body>` dan tambahkan skrip kecil di `<head>` untuk membaca tema tersimpan (`localStorage` key `theme`, fallback `prefers-color-scheme`) lalu menambah class `dark`/`light` di `<html>`; body dibuat transparan; `SystemStatusView` full screen |
| `src/app/not-found.tsx`, `error.tsx`, `(app)/error.tsx`, `loading.tsx` | Tidak perlu perubahan struktur; otomatis mengikuti root layout/background |

### 7.6 Print / PDF

Di `@media print` pada `globals.css`:

```css
.site-bg { display: none !important; }
html, body { background: #ffffff !important; }
```

Preview PDF dan dialog print tetap memakai latar putih solid. Export PDF via route API tidak terpengaruh.

---

## 8. Shadow & Elevation System

> **Update implementasi:** nilai shadow di bawah sudah dikurangi agar lebih halus daripada angka awal di plan. Khusus halaman login (`/login`), seluruh shadow di-nol-kan: card, logo, tombol kembali, dan vignette background memakai `box-shadow: none` / tanpa vignette.

Tujuan: bayangan terasa konsisten dan tidak "berat".

| Elemen | Token | Light | Dark |
|---|---|---|---|
| Card biasa | `shadow-card` | Bayangan tipis, luas, lembut | Lebih dalam, sedikit lebih lebar |
| Login card / panel utama | `shadow-panel` | Elevasi tinggi namun halus | Elevasi tinggi, tepi atas mendapat highlight tipis |
| Topbar / public navbar | `shadow-bar` | Hanya bayangan bawah tipis | Bayangan bawah + inner highlight |
| Sidebar desktop | `shadow-sidebar` | Bayangan ke kanan tipis | Bayangan ke kanan lebih dalam |
| Background viewport | `--site-bg-inset` + vignette | Vignette 12% | Vignette 48–55% |

Aturan:

- Tidak semua elemen diberi blur; `backdrop-blur` hanya untuk chrome (sidebar, topbar, public navbar, chip kecil) dan card login. Card data/tabel tetap solid agar performa dan keterbacaan aman.
- Fallback:

```css
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass-chrome { background: var(--card); }
  .glass-sidebar { background: var(--sidebar); }
}
```

- `prefers-reduced-transparency: reduce` (jika didukung) → matikan blur dan gunakan permukaan solid.

---

## 9. Aksesibilitas

- Gambar background murni dekoratif: `alt=""`, `aria-hidden="true"`, tidak bisa difokus, `pointer-events-none`.
- Teks isi tidak boleh diletakkan langsung di atas foto tanpa scrim/card. Target kontras WCAG AA: teks normal ≥ 4.5:1, teks besar ≥ 3:1.
- `--muted-foreground` di atas foto light rawan turun kontras → gunakan chip/glass atau pastikan overlay di area itu cukup terang.
- Fokus keyboard (`ring`) harus tetap terlihat di atas background.
- `prefers-reduced-motion`: matikan transisi opacity/filter background.
- `forced-colors: active`: sembunyikan `.site-bg`, gunakan warna sistem solid.
- Uji dengan axe/Lighthouse dan tab keyboard di halaman login, publik, dashboard, dan dialog/sheet.

---

## 10. Performa

- `preload` + `fetchPriority="high"` hanya untuk background; file sumber ±30 KB.
- Satu elemen `<img>` dengan `fill`; `sizes="100vw"`; tidak ada gambar kedua untuk dark mode.
- Tetap `position: fixed` — hindari `background-attachment: fixed`.
- Batasi `backdrop-filter` pada elemen chrome; jangan pada seluruh card/tabel.
- Tidak ada JavaScript scroll listener/parallax.
- Jangan gunakan `will-change: transform` permanen pada layer background (boros memori GPU); cukup `transform` biasa.
- Jika nanti kualitas 4K dianggap kurang: minta file sumber resolusi lebih tinggi (≥1920×1080 atau ≥2560×1440) lalu ganti `public/bc.avif`; tidak disarankan mengandalkan upscale berlebihan.

---

## 11. Tahapan Implementasi

### Fase 0 — Persiapan (15 menit)
- Buat branch kerja terpisah; pastikan perubahan `public-pekerjaan-view.tsx` dan `bc.avif` tidak tertimpa.
- Catat baseline screenshot halaman utama (public dashboard, login, app dashboard) untuk light/dark sebelum perubahan.

### Fase 1 — Fondasi background (1–2 jam)
- Tambahkan token `--canvas`, `--site-bg-*`, `--glass-*`, `--elevation-*` di `globals.css`.
- Buat `SiteBackground`.
- Pasang di root layout + wrapper `relative z-10`.
- Pastikan background tampil di balik konten dan tidak menutupi klik.
- Verifikasi tidak ada error hydration/flash di light/dark.

### Fase 2 — Buka shell yang menutupi background (1–2 jam)
- `PublicShell`, `PublicNavbar`, `login`.
- `SidebarInset`, `AppSidebar`, `Topbar`, aturan glass sidebar.
- Terapkan `shadow-card` pada `Card` dan shadow panel pada card login.
- Cek sticky topbar, sidebar collapse tablet, drawer mobile.

### Fase 3 — State khusus & print (1 jam)
- Loader, `SystemStatusView`, 404, `global-error`.
- Aturan print dan `forced-colors`.
- Pastikan halaman error/offline tetap menampilkan background dan tema yang benar.

### Fase 4 — Tuning visual & responsif (1–2 jam)
- Terapkan tabel breakpoint; cek crop foto di mobile portrait dan ultrawide.
- Tuning opasitas/overlay berdasarkan screenshot nyata, bukan hanya angka.
- Rapikan teks di atas background (chip timestamp, tombol kembali login, 404).

### Fase 5 — QA & finalisasi (1–2 jam)
- Jalankan build/lint/typecheck yang tersedia (`npm run build`, `npm run lint`).
- Uji matriks perangkat, tema, rute, print, aksesibilitas, dan performa.
- Review diff; pastikan tidak ada file pengguna lain yang ikut berubah tanpa sengaja.

Estimasi total: **±1 hari kerja** untuk implementasi dan QA visual.

---

## 12. Checklist Pengujian

### Perangkat / viewport
- [ ] 320×568, 360×800, 390×844, 430×932 (mobile portrait)
- [ ] 844×390 (mobile landscape)
- [ ] 768×1024, 820×1180 (tablet portrait)
- [ ] 1024×768, 1280×720, 1366×768, 1440×900
- [ ] 1920×1080, 2560×1440, 3440×1440 (ultrawide)

### Tema
- [ ] Light: foto terlihat lembut, bayangan halus, teks terbaca
- [ ] Dark: foto tidak membuat halaman terlalu ramai, bayangan dalam tapi tidak pekat
- [ ] Toggle light ↔ dark di public, login, dan app tanpa flash/kedip
- [ ] Reload halaman di kedua tema: tidak ada flash putih/hitam sebelum paint
- [ ] Mode `system`: mengikuti perubahan tema OS

### Rute
- [ ] `/`, `/data-pekerjaan`
- [ ] `/login`
- [ ] `/dashboard`, `/pekerjaan`, `/pekerjaan/baru`, detail/edit/ajukan
- [ ] `/pengajuan`, detail pengajuan
- [ ] `/notifikasi`, `/admin/users`, `/admin/pengaturan`
- [ ] Loading, 404, error/offline/maintenance, global-error

### Interaksi & layout
- [ ] Background diam saat scroll; tidak ada horizontal scroll di 320px
- [ ] Topbar tetap sticky; sidebar fixed; tidak ada lompatan layout
- [ ] Drawer mobile, sheet filter, dialog, popover, dropdown tampil di atas background dan tetap solid
- [ ] Card, tabel, form, tombol, badge, chart tidak berubah fungsi
- [ ] Fokus keyboard terlihat di semua halaman
- [ ] `prefers-reduced-motion`, `forced-colors`, dan browser tanpa `backdrop-filter` tetap layak

### Print & performa
- [ ] Print browser: background dan chrome hilang, isi putih
- [ ] Preview/export PDF tidak mengandung background foto
- [ ] Network: background hanya satu request utama, ukuran wajar
- [ ] Lighthouse tidak menunjukkan penurunan performa/aksesibilitas yang signifikan

---

## 13. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Sumber 750×500 kurang tajam di 4K/ultrawide | Foto tampak blur | Blur tipis + overlay + scale; siapkan opsi ganti sumber resolusi tinggi |
| Kontras teks turun di light mode | Teks sulit dibaca | Card solid, scrim kuat, chip untuk teks kecil; uji kontras |
| `backdrop-filter` berat di perangkat low-end | Scroll tersendat | Batasi blur ke chrome; fallback solid; jangan blur card data |
| Stacking context salah | Background menutup konten atau portal | Gunakan `z-0` + wrapper `relative z-10`; uji sheet/dialog/dropdown |
| Kelas `bg-background` di shared component menutupi background | Background tidak muncul di sebagian halaman | Audit menyeluruh `bg-background`, `bg-muted`, `bg-white` pada wrapper full-page |
| Perubahan token dark memengaruhi komponen lain | Badge/alert kontras berubah | Pisahkan token background dulu; perubahan palet dark sebagai langkah opsional + regresi visual |
| Global error tidak punya ThemeProvider | Tema/background tidak konsisten saat error total | Bootstrap tema ringan + `<SiteBackground />` di `global-error.tsx` |
| Background ikut tercetak | Boros tinta / PDF kotor | Aturan `@media print` + uji ekspor PDF |

---

## 14. Kriteria Selesai

1. Semua rute di atas menampilkan background `bc.avif` yang sama, tanpa halaman yang tertutup warna solid.
2. Tema light dan dark sama-sama lolos uji keterbacaan dan terlihat profesional.
3. Shadow konsisten pada card, panel login, topbar, navbar publik, sidebar, dan bingkai background.
4. Tidak ada masalah di 320px maupun ultrawide; crop foto tetap menampilkan pekerja/crane dengan baik.
5. Tidak ada flash tema, layout shift, horizontal scroll, atau overlay yang menghalangi klik.
6. Print/PDF bersih tanpa background.
7. Tidak ada perubahan fungsi bisnis, data, atau logika sidebar/tabel.
