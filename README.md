# Apartement — tur interior berbasis scroll

Landing page interior hunian: satu gerakan scroll membawa kamera melewati pintu ke ruang berikutnya.
HTML, CSS, dan JavaScript murni dengan satu kanvas WebGL, tanpa framework dan tanpa proses build.

**Demo:** https://andreasale.github.io/apartement-scroll/

![Pintu masuk](klip/keyframes/K1.jpg)

## Fitur

- Satu gestur scroll, geser, atau tombol panah = satu ruang, maju maupun mundur
- Isi tiap pintu adalah foto ruang berikutnya, sehingga perpindahannya menyambung
- Shader GLSL untuk gerak masuk pintu, buram gerak, dan penajaman
- Gerak berbasis pegas yang tidak bergantung pada frame rate
- Resolusi adaptif, dukungan layar Retina, tata letak khusus layar tegak, dan `prefers-reduced-motion`
- Opsional: pemutar klip video antar-ruang (lihat [RENCANA.md](RENCANA.md))

## Menjalankan di komputer

```bash
python3 -m http.server 4173
```

Lalu buka `http://localhost:4173`. Tambahkan `?fps=1` untuk melihat frame per detik.

## Menyesuaikan

Isi `CONTACT` di `app.js` (nomor WhatsApp atau email) agar formulir kontak bisa mengirim pesan.

## Catatan

Visual ruang dibuat dengan AI sebagai ilustrasi, bukan foto properti yang benar-benar ada.
Perpindahan ruang adalah efek kamera di atas foto diam, bukan rekaman video.
