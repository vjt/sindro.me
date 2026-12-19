---
title: "La console che sente urlare"
date: 2026-12-19
draft: true
tags: [home-assistant, batocera, dualsense, linux-kernel, wayland, claude-code, ai-generated]
description: "ha-batocera adesso ascolta: il microfono di un DualSense sente quando i bimbi urlano, e sulla TV compare un triangolo. Insieme alle pause e al limite giornaliero annunciati dalla TV, è come provo a gestire Super Mario. Dentro: il protocollo audio del pad, una patch al kernel, un overlay Wayland in Python puro, e un agente con cui ho fatto tutto parlando."
image: triangle.jpg
featuredImage: triangle.jpg
---

Con i bimbi e Super Mario i problemi sono due: quanto ci giocano, e quanto
urlano mentre ci giocano, uno contro l'altro. Per il primo **joker**, la
console sotto la TV, ha già le sue regole: una pausa dopo un tot di gioco di
fila, un limite giornaliero, e una voce che lo annuncia dalla TV qualche
minuto prima che il gioco si fermi. Da oggi ha anche un orecchio: il
microfono di un DualSense appoggiato vicino a loro. Se la stanza resta sopra una certa soglia
per 8 secondi su 12, sopra il gioco compare un triangolo giallo. Per ora
avvisa e basta; il gioco congelato arriva dopo.

È tutto dentro [ha-batocera](https://github.com/vjt/ha-batocera), la mia
integrazione Home Assistant per [Batocera](https://batocera.org), e il punto
è che a dirlo è la console: subito, ogni volta, sempre allo stesso modo. Per
ascoltare il pad abbiamo dovuto patchare il kernel, e l'abbiamo fatto
parlando: io dal telefono, con la pagina vocale di
[pavarotti](https://github.com/vjt/pavarotti), e un agente Claude Code che
vive su un Raspberry Pi e bada alla console. Tra una cazzata e l'altra stiamo
mettendo in piedi un ecosistema, ed è una figata.

Da qui in giù si scende un piano alla volta: le regole, l'orecchio, i numeri,
il pad, il kernel, il triangolo, Home Assistant, e com'è andata la giornata.

## Il tempo di gioco

Il [post su ha-batocera](/it/posts/2026-11-15-batocera-in-home-assistant/)
raccontava i primi limiti: un tetto giornaliero, una fascia oraria, un blocco
manuale. Da allora sono arrivate le pause. Imposti un blocco di gioco e una
pausa, in minuti: giocato il blocco di fila, la console si chiude per la
durata della pausa, e un gioco lanciato nel frattempo si ferma appena parte.
Le pause corte tra una partita e l'altra non azzerano il conto; una lunga
quanto la pausa sì. Un admin può iniziare una pausa a mano, finirla prima, o
far ripartire da zero il tempo di oggi. La pagina dice BREAK UNTIL 15:30, o
GAME OVER.

E la console parla. Scegli un motore di sintesi vocale di Home Assistant
nelle opzioni dell'integrazione; Home Assistant gli fa dire la frase, manda
l'MP3 alla console via MQTT, e il demone lo suona con `ffmpeg` sopra l'audio
del gioco. Da me è una voce [Piper](https://github.com/rhasspy/piper),
`en_US-ryan`, attraverso l'integrazione
[Wyoming](https://www.home-assistant.io/integrations/wyoming/). Le frasi sono
in inglese:

| Quando | Cosa dice |
|--------|-----------|
| prima della fine | «10 minutes left. Then it is time for a break of 2 hours.» |
| il gioco si ferma | «Time is up. 2 hours of break now. You can play again at 3 30.» |
| un gioco lanciato a console chiusa | «No games now. You can play again at 3 30.» |

Con qualche minuto di preavviso la fine non arriva mai a sorpresa, e non c'è
nessuno con cui trattare.

## L'orecchio

Il DualSense ha un microfono. Un pad in più, quello grigio, sta appoggiato
vicino ai bimbi e ascolta. Ogni secondo la console ne misura il volume (RMS,
in dBFS) e tiene gli ultimi 12. Quando 8 di quei 12 secondi sono sopra la
soglia, -25 dBFS di default, è un urlo:

- sopra il gioco compare il triangolo, per 6 secondi;
- Home Assistant lo conta e lancia l'evento `batocera_yell`, con i livelli
  di quei secondi, da usare in un'automazione (una notifica sul telefono,
  per esempio);
- la console resta sorda per 30 secondi, e anche mentre parla lei, così non
  si sente da sola.

Un grido isolato non basta: un'esclamazione ci sta, una stanza che resta a
quel volume no.

**L'audio non esce mai dalla console, e non viene salvato.** Il processo che
legge il pad decodifica l'audio e ne calcola il volume; fuori da lui esistono
solo numeri, una riga al secondo nel log, per tarare la soglia.

## I numeri

Le prime letture: stanza tranquilla intorno a -55 dBFS, picchi di -2,5 dBFS
quando si urla. Poi mezz'ora di bimbi a Mario Party, misurata a finestre di un
secondo:

| | dBFS |
|---|---|
| mediana | -53,3 |
| 95° percentile | -24,9 |
| 99° percentile | -19,8 |
| massimo | -15,2 |

Mai più di 4 secondi di fila sopra -25. Da lì la regola degli 8 su 12:
applicata a quella mezz'ora, non scatta mai. La soglia si sposta da Home
Assistant con uno slider, da -40 a -10 dBFS; più è bassa, più è sensibile.

Il giro di prova l'abbiamo fatto nel pomeriggio, su un pad vero, con i bimbi
che giocavano. Poi sono entrato in sala, ho urlato io, ed è comparso il
triangolo.

Costa poco: il demone lo 0,5 % di CPU, il lettore del pad l'1,3 %. La batteria
del pad è passata dal 100 al 95 % in 17 minuti di ascolto.

## Il pad, da vicino

Su Bluetooth il DualSense manda il microfono dentro gli stessi report HID dei
tasti, ma solo se glielo chiedi. Lo accende un output report 0x32, un
pacchetto «audio control» con un byte di flag: 0x03 acceso, 0x02 spento.
Il lettore lo rimanda ogni 2 secondi, perché c'è chi ha visto lo stream
fermarsi da solo dopo 7-15 secondi.

L'audio arriva nell'input report 0x31, lo stesso dei tasti: il nibble basso
del secondo byte dice 1 per lo stato del pad, 2 per il microfono. Poi un
contatore dei frame, un pacchetto [Opus](https://opus-codec.org/) da 71 byte
(CELT, 10 millisecondi) e un CRC-32. Un centinaio di frame al secondo,
decodificati a 48 kHz mono da `libopus`, che Batocera ha già, chiamata da
Python con `ctypes`.

Niente di questo l'abbiamo scoperto noi: l'avevano già mappato
[dualsensectl](https://github.com/nowrep/dualsensectl),
[DS5Dongle](https://github.com/awalol/DS5Dongle),
[dualsense-linux-tools](https://github.com/lorek123/dualsense-linux-tools) e
[dualwave](https://github.com/jpbjesus/dualwave).
[PROTOCOL.md](https://github.com/vjt/dualsense-mic/blob/master/docs/PROTOCOL.md)
dice cosa viene da chi, e cosa abbiamo misurato su joker.

## Il kernel

Qui il guaio. Il driver `hid-playstation` legge ogni report 0x31 come stato
del pad, quindi i byte dell'Opus diventano posizioni di stick e tasti: input
fantasma. E siccome il bit 2 del terzo byte dei tasti è il tasto mute, il
driver ogni tanto «lo vede premuto» e spegne il microfono, LED compreso.
Misurato su joker col driver di serie: un secondo di audio, poi silenzio e
mute acceso.

La correzione esisteva già. Du Yijie l'ha mandata a linux-input il 25
novembre, [la v2 di «HID: playstation: ignore DualSense Bluetooth microphone
reports»](https://lore.kernel.org/linux-input/SY8PR01MB9299DCC08E94B1569D076B62D1432@SY8PR01MB9299.ausprd01.prod.outlook.com/),
dopo averlo segnalato [sul Bugzilla di Red Hat](https://bugzilla.redhat.com/show_bug.cgi?id=2554570):
il driver guarda il byte dopo l'id del report e, se è audio, lo ignora.
hidraw il frame lo riceve ancora, evdev no. Grazie, Du Yijie.

La nostra sta sopra la sua ed è piccola: un parametro del modulo,
`ignore_mic_mute_button`, spento di default. Acceso, il tasto mute non fa
niente e il LED resta spento. Il demone lo accende solo mentre un microfono
ascolta, e rimette il valore di prima quando smette.
[dualsense-mic](https://github.com/vjt/dualsense-mic) tiene la serie un
commit alla volta: il file di Linux 7.3.9, le due patch di Batocera, quella di
Du Yijie, la nostra, più il lettore e due strumenti di misura.

Due paranoie, entrambe nel demone:

- **Accende il microfono solo con la prova del driver**, cioè se quel
  parametro esiste. Niente tentativi: con il driver di serie il tentativo
  stesso è l'input fantasma. Senza prova, Home Assistant mostra una
  riparazione, «il microfono resta spento».
- **Non tocca un pad che qualcun altro sta leggendo.** SDL legge il pad da
  hidraw per conto suo, e un emulatore che lo usa scambierebbe l'audio per
  tasti. Se un altro processo ha aperto l'hidraw del pad, quel pad non
  ascolta: è `busy`, finché l'altro non molla.

Su joker il modulo patchato gira caricato a mano, e i pad sono rimasti
connessi. Il kernel, un 7.3.9 compilato come lo compila Batocera, è già
ricompilato con tutte e due le patch: ci riavvio quando c'è qualcuno in casa,
perché una console che non riparte non la sistemo da fuori. Il piano è
proporre le patch prima a Batocera, nei suoi `linux_patches`, poi al kernel
mainline. Se Batocera il parametro del mute non lo vuole, pazienza: senza, il
tasto mute muta, e Home Assistant mostra il pad come `muted`.

## Il triangolo

Il triangolo deve stare sopra un gioco a schermo intero. Il desktop di
Batocera è Wayland ([labwc](https://labwc.github.io/)), e `overlay.py` parla
il protocollo di Wayland direttamente sul socket del compositor, in Python
puro: `socket`, `struct`, `mmap`, un `memfd` per i pixel, passato al
compositor con `SCM_RIGHTS`. Niente `libwayland`, niente binari. Chiede una
superficie del protocollo
[wlr layer-shell](https://gitlab.freedesktop.org/wlroots/wlr-protocols/-/blob/master/unstable/wlr-layer-shell-unstable-v1.xml)
sul livello overlay, quello sopra lo schermo intero, con una regione di input
vuota: non prende tasti, pad o puntatore, il gioco non se ne accorge. Il
disegno è a righe orizzontali, niente loop sui pixel.

Perché così: ha-batocera è pubblica, deve girare su qualsiasi architettura, e
su Batocera un compilatore non c'è. Un binario per architettura in un repo
pubblico, no. `ctypes` su `libwayland`, con le tabelle del protocollo rifatte
a mano, vuol dire che un errore è un segfault; in Python puro un errore è
un'eccezione.

![New Super Mario Bros. Wii in Dolphin su joker, senza triangolo: la festa di Peach, prima che arrivino Bowser Jr. e i Bowserotti](/posts/2026-12-19-yell-guard/nsmbwii.jpg)

In cima al post c'è lo stesso gioco, in
[Dolphin](https://github.com/dolphin-emu/dolphin), col triangolo sopra.

## Home Assistant

Come per i limiti, Home Assistant decide e la console obbedisce. Su un topic
MQTT le manda quali pad ascoltare, la soglia e la finestra; la console misura,
disegna il triangolo e dice quando ha sentito un urlo. Il resto è di Home
Assistant:

- `switch.<console>_microphone`, l'interruttore; negli attributi lo stato di
  ogni pad e la sua batteria;
- `number.<console>_yell_threshold`, lo slider della soglia;
- `sensor.<console>_yells_today`, gli urli di oggi, e quando l'ultimo;
- `button.<console>_reset_yells`, il conto da capo;
- nelle opzioni, «Listening pads»: quali DualSense ascoltano, tra quelli che
  la console ha visto.

![La pagina della console in Home Assistant: l'interruttore Microphone e Reset yells accanto ai comandi del gioco, Yells today tra i sensori, lo slider Yell threshold a -25 dBFS sotto i limiti](/posts/2026-12-19-yell-guard/ha-controls.jpg)

Tutto spento finché un admin non lo accende, e solo un admin lo cambia, come
per i limiti. Ci sono anche dei limiti onesti, e il README li dice: un pad
mutato, spostato o spento non sente niente, e la console non lo impedisce, lo
mostra; per ora funziona solo il DualSense su Bluetooth, e solo con un driver
patchato.

La metà del demone è la [PR #38](https://github.com/vjt/ha-batocera/pull/38),
quella di Home Assistant la [PR #39](https://github.com/vjt/ha-batocera/pull/39):
tutte e due dentro la
[0.15.0](https://github.com/vjt/ha-batocera/releases/tag/v0.15.0).

## Com'è andata

Alle 11:35 ho mandato un vocale dalla pagina di pavarotti: misura quanto
urlano i bimbi, col microfono del pad. pavarotti è come parlo con i miei
agenti dal telefono: una pagina web per sessione, [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
trascrive in casa, la sessione risponde, Piper legge la risposta
ad alta voce. Dall'altra parte c'era l'agente di joker, una sessione di
[Claude Code](https://claude.com/claude-code) in tmux su un Raspberry Pi.

Per mezzogiorno avevamo il protocollo, l'input fantasma, la patch di Du
Yijie, il modulo patchato su joker e le prime letture. Verso le 12:15
dualsense-mic è diventato pubblico. Poi la mezz'ora di Mario Party. Nel
pomeriggio progetto, piano, implementazione e review, fatti da subagenti, con
me a decidere. Il giro di prova, il mio urlo, e alle 18 la PR del demone era
dentro.

I pezzi, tutti pubblici:

- [ha-batocera](https://github.com/vjt/ha-batocera): l'integrazione, la
  console dentro Home Assistant;
- [dualsense-mic](https://github.com/vjt/dualsense-mic): le patch del driver,
  il lettore, il protocollo;
- [pavarotti](https://github.com/vjt/pavarotti): la voce, dal telefono agli
  agenti e ritorno;
- [claude-tgbot](https://github.com/vjt/claude-tgbot): lo stesso agente su
  Telegram;
- [watchd](/it/posts/2026-11-28-watchd/): come una sessione resta in
  ascolto dei messaggi tutto il giorno;
- [batocera-skill](https://github.com/vjt/batocera-skill): le trappole di
  Batocera, scritte per l'agente;
- [claude-ha](/it/posts/2026-11-28-claude-ha/): il mio Home Assistant in
  git, guidato da Claude Code.

## Cosa viene dopo

La seconda fase è progettata, non ancora costruita. Una modalità in cui la
console non avvisa soltanto: un paio di avvisi a voce, poi il gioco
congelato, mai chiuso (un SIGSTOP all'emulatore e un SIGCONT alla fine), per
un tempo che cresce a ogni ricaduta, con un conto alla rovescia sopra il
gioco. I minuti congelati non contano come gioco, e il conto riparte a
mezzanotte.

E un'idea, per ora solo quella: l'accelerometro del pad, per accorgersi di un
bimbo che si alza e salta invece di stare seduto.
