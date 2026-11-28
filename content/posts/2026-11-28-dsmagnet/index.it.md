---
title: "dsmagnet: Download Station dal telefono, fatta in un'ora"
date: 2026-11-28
tags: [synology, download-station, pwa, claude-code, ai-generated]
description: "M'ero rotto di usare Download Station dal telefono nella modalità desktop di DSM. Così con Claude Code ci abbiamo fatto un'app a misura di telefono in un'ora: un pacchetto DSM, il tuo login DSM, nient'altro da far girare."
image: cover.jpg
featuredImage: cover.jpg
---

M'ero rotto di usare Download Station dal telefono nella modalità desktop di
DSM: pizzica, zooma, tocca la riga sbagliata, ricomincia. L'app di Synology non
c'è più, le altre vogliono l'abbonamento.

Così stamattina con Claude Code abbiamo fatto **dsmagnet**, in un'ora circa. È
un piccolo pacchetto DSM che dà a Download Station una schermata fatta per il
telefono. Copi un link magnet, apri l'app, incolli, scegli la cartella, Add.
Sotto ci sono i tuoi download: un colore per stato, avanzamento, seeding
misurato sul rapporto impostato in Download Station, velocità in download e in
upload, pausa, riprendi, togli, filtri e ordinamento.

**[Installala sul tuo DS: ultima release →](https://github.com/vjt/dsmagnet/releases/latest)**
· [tutte le release](https://github.com/vjt/dsmagnet/releases)

![dsmagnet sul telefono: il campo per aggiungere, i filtri e i download (dati di esempio)](/posts/2026-11-28-dsmagnet/screenshot.it.jpg)

La serve DSM dal suo server web e usa il tuo login DSM, codice a due fattori
compreso (iOS te lo compila). Niente container, niente porte in più, nessun
secondo demone di download: a scaricare è sempre Download Station. Aggiungila
alla schermata Home e si comporta come un'app.

## Installazione

1. Scarica `dsmagnet-<versione>-noarch.spk` dall'
   [ultima release](https://github.com/vjt/dsmagnet/releases/latest).
2. In DSM: **Centro pacchetti → Installazione manuale**, scegli il file. Il
   pacchetto non è firmato da Synology, quindi DSM può avvisarti: conferma.
3. Sul telefono apri
   `https://<il-tuo-nas>:<porta-https-dsm>/webman/3rdparty/dsmagnet/index.html`,
   poi **Condividi → Aggiungi alla schermata Home**, e fai il login una volta.

Serve DSM 7 con Download Station. Il codice è MIT, su
[GitHub](https://github.com/vjt/dsmagnet).
