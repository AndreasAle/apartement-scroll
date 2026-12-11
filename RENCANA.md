# Apartement: rencana tur satu-shot

## Audit versi sekarang

| Masalah | Penyebab | Status |
|---|---|---|
| Ruangan tidak menyambung | Tiap foto dibuat AI terpisah; isi pintu berbeda dari ruang berikutnya | Diatasi: isi pintu = foto berikutnya |
| Terasa foto yang di-zoom | Sumbernya foto diam: tidak ada sisi samping, tidak ada parallax asli | Hanya bisa diatasi dengan klip video atau model 3D |
| Foto lunak | Dikecilkan ke 2048 dan dirender di bawah resolusi Retina | Diatasi; batas sumber 2720 x 1536 |
| Kamar Utama hilang dari tur | Fotonya tidak punya pintu | Kembali otomatis saat 7 klip tersedia |

Three.js, depth map, dan GSAP tidak menambah informasi yang tidak ada di foto. Yang kurang adalah bahan gambarnya, jadi tidak dipakai.

## Denah induk

Lihat `denah.svg`.

## Storyboard dan naskah klip

Buat di layanan video AI yang menerima **bingkai awal dan bingkai akhir**. Bingkai ada di `klip/keyframes/`.
Setelan: 16:9, 1080p atau lebih, 5 detik. Simpan sebagai `klip/1.mp4` sampai `klip/7.mp4`.

Tempel kalimat dasar ini di setiap klip:

> Single continuous cinematic stabilizer shot, one take, no cuts, no morphing. Eye height 1.5 m, 24 mm lens, steady natural speed with gentle ease in and ease out. Architecture, furniture, materials and daylight stay exactly the same as in the frames. Photorealistic architectural footage.

| Klip | Awal | Akhir | Tambahan naskah |
|---|---|---|---|
| 1 | K1 | K2 | The camera walks forward along the path and through the wide entrance opening into the living room. |
| 2 | K2 | K3 | The camera passes beside the coffee table, the sofa leaves the frame at the sides, and goes through the opening into the dining room. |
| 3 | K3 | K4 | The camera glides past the long dining table and through the opening into the kitchen. |
| 4 | K4 | K5 | The camera crosses the kitchen, climbs the concrete staircase and arrives in the upstairs bedroom. |
| 5 | K5 | K6 | The camera moves past the foot of the bed and turns right into the next bedroom. |
| 6 | K6 | K7 | The camera walks to the doorway on the right and enters the bathroom. |
| 7 | K7 | K8 | The camera walks between the vanity and the bathtub, through the doorway, into the living room facing the sea. |

Cek tiap klip sebelum dipakai: tidak ada perabot yang meleleh atau berubah bentuk, tidak ada potongan. Ulangi yang gagal.
Klip 4 dan 5 paling sulit, karena bingkai awal dan akhirnya paling jauh berbeda.
Mulai dari klip 1 dulu untuk menilai mutu layanan sebelum membuat sisanya.

## Memasang klip

```bash
swift klip/siapkan.swift
```

Setelah ketujuh klip lengkap, website otomatis memakai klip (8 ruang). Selama belum lengkap, efek pintu yang sekarang tetap dipakai.

## Cek kelancaran di Mac

Buka `localhost:4173/?fps=1`. Angka di pojok kiri bawah adalah frame per detik.
