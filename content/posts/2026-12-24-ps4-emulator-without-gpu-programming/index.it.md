---
title: "Come ho contribuito a un emulatore PlayStation 4 senza sapere niente di GPU"
date: 2026-12-24
tags: [shadps4, emulation, open-source, claude-code, renderdoc, testing, ai-generated]
description: "In shadPS4 0.22.0 ci sono sette mie pull request, e io di GPU non so niente. Cosa l'ha reso possibile: chiedere prima, un banco di prova che un LLM sa usare da solo, modifiche piccole e una manciata di istruzioni."
image: cover.jpg
featuredImage: cover.jpg
---

![Un robot marionetta gioca col pad in mezzo ai suoi attrezzi da lavoro, accanto si apre una spirale di numeri e sopra una persona tiene i fili](/posts/2026-12-24-ps4-emulator-without-gpu-programming/cover.jpg)

[shadPS4](https://github.com/shadps4-emu/shadPS4) è un emulatore PlayStation 4
open source. Ieri è uscita la versione 0.22.0, e dentro ci sono sette mie pull
request. Tutte insieme aggiungono 28 righe e ne tolgono 5. Il codice l'ha
scritto Claude, e io non so programmare una GPU: non una riga, non un concetto.

Però faccio il software engineer, e quella era la metà che potevo metterci io.
L'altra si affitta un tanto al mese.

## Prima si chiede

Prima di mandare qualunque cosa ho letto le
[note per chi contribuisce](https://github.com/shadps4-emu/shadPS4/blob/main/CONTRIBUTING.md),
che hanno una sezione sull'AI: leggila tutta, è corta. Chi usa l'AI senza dirlo
rischia il ban, e mi sembra giusto. Poi sono andato sul loro Discord e ho
chiesto: sono un software engineer, non un programmatore di GPU, un LLM lo so
usare, posso contribuire così?

La risposta è stata sì, basta che non siano duemila righe di slop e che le
descrizioni siano scritte a mano. Quindi ogni mia pull request dice che la
modifica l'ha fatta Claude e che io l'ho solo provata, e tutte tranne una
aggiungono meno di cento righe. Anche le descrizioni sono scritte a mano. A
quattro mani: due sono mie, due del robot.

## Occhi e mani

Un LLM che può solo leggere il codice tira a indovinare. Per smettere deve far
partire il gioco, arrivare alla scena rotta, guardarla, e rifare tutto dopo la
correzione. Per questo serve un banco di prova, e il nostro è sul mini PC sotto
la TV:

- **Il lancio.** Uno script avvia un gioco con una build qualsiasi
  dell'emulatore, con la stessa configurazione di quando giochiamo, e tiene il
  log.
- **Le mani.** Una tastiera virtuale, a livello di kernel. Per alcuni giochi ho
  spiegato io cosa premere e quando. Per altri l'agente ci è arrivato da solo:
  preme un tasto, fa uno screenshot, lo guarda, decide il passo dopo. Una volta
  che sa la strada, la strada diventa uno script e nessuno deve più cercarla.
- **Gli occhi.** Screenshot e video. «Il personaggio sfarfalla» è un'opinione;
  «la sua luminosità salta in 1588 fotogrammi su 2217» è un numero, e dopo la
  correzione erano 0 su 2129.
- **Il microscopio.** [RenderDoc](https://renderdoc.org/) registra tutto quello
  che la GPU fa in un fotogramma. Per girarci dentro col mouse bisogna sapere
  cosa si sta guardando. L'agente invece lo comanda da Python, con una
  quarantina di piccoli script, uno per domanda: che passaggi ci sono in questo
  fotogramma, cosa è collegato a questa draw, quale test ha scartato questo
  pixel.

Quando qualcosa si rompe, l'agente lancia il gioco, arriva alla scena, cattura
il fotogramma e lo interroga. Io seguo dal telefono.

![God of War, lo stesso momento senza e con la correzione: a sinistra le copie dei rami dell'albero che cade restano nel cielo](/posts/2026-12-24-ps4-emulator-without-gpu-programming/sky-before-after.jpg)

Questo è God of War, senza e con
[una delle correzioni ancora aperte](https://github.com/shadps4-emu/shadPS4/pull/5798). I rami
di un albero che cade restavano stampati nel cielo. Il gioco azzera una maschera
una volta per fotogramma, l'emulatore non portava mai l'azzeramento nella copia
della GPU, e il cielo non veniva disegnato dove la maschera vecchia diceva che
c'era davanti qualcosa. Da solo non l'avrei trovato.

## La parte che sapevo fare

Un comando fa girare nove giochi, in circa mezz'ora. Tre vengono portati a una
scena nota, sei devono solo restare in piedi due minuti; registra i fotogrammi
al secondo, conta gli assert, fa gli screenshot e rimette i salvataggi
com'erano. Ogni build ci passa prima che qualcuno ci
giochi, e viene confrontata con quella di prima.

È normalissima ingegneria del software, ed è quello che mi permette di mandare
codice che non so giudicare fino in fondo. «Su questo gioco funziona» è facile.
«Su questo gioco funziona e gli altri otto sono uguali a ieri» è quello che
serve a un maintainer.

La correzione che preferisco con la GPU non c'entra: God of War si piantava, con l'audio che andava
avanti. L'agente ha attaccato un debugger al processo bloccato e ha trovato un
thread addormentato su un lock libero: la sveglia era andata persa. Ha scritto
uno stress test solo per quel lock, che si bloccava 20 volte su 20. Con la
correzione, 0 su 20.
[La correzione sono due righe](https://github.com/shadps4-emu/shadPS4/pull/5821).

## Cosa so giudicare e cosa no

Il codice lo guardo prima che esca, e con la mia esperienza capisco più o meno
se una modifica ha senso. Quello che non so fare è ragionare sui suoi effetti
collaterali e su come funziona una GPU dentro, e ai maintainer
[l'ho detto](https://github.com/shadps4-emu/shadPS4/pull/5826):

> I look at the code before submitting it and I ensure it's not 2k lines of
> slop - but ultimately I lack the skills to properly review it so that's where
> I lean on you.

Sta in una discussione in cui un maintainer aveva appena bocciato una soglia
sulla dimensione in una mia correzione: un'euristica, dove si poteva fare un
controllo vero. Aveva ragione. La soglia è sparita, la correzione è migliorata,
e la lezione è finita nelle istruzioni dell'agente, quindi vale per tutte le
correzioni venute dopo.

## Le istruzioni

Questo è quello che l'agente legge all'inizio di ogni sessione, tolte le
bestemmie:

```markdown
- Misura prima di diagnosticare. Nessuna causa senza una misura; un'ipotesi
  va chiamata ipotesi.
- Correggi la causa alla radice. Niente soglie, numeri magici, casi speciali
  per gioco, «sotto X va bene così». Se la causa non è chiara, continua a
  misurare.
- Una modifica logica per commit. Niente commentoni nel codice.
- Confronta la stessa scena con le stesse impostazioni, prima e dopo.
- Fai girare tutta la regressione su ogni build, poi guarda gli screenshot:
  un mondo tutto nero passa lo stesso.
- Mai riportare un risultato che non hai eseguito e registrato. Se un test è
  fallito o è stato saltato, dillo.
- Una piccola anomalia è la firma di qualcosa. Scopri di cosa.
- Scrivi le misure in un file mentre lavori: il contesto viene svuotato, il
  file resta.
- Ai maintainer: prima la conclusione, poi le prove, nient'altro. Il loro
  codice lo conoscono meglio di te.
- Formatter e CI verdi prima di toccare una pull request.
```

Quasi ogni riga è lì perché una volta l'abbiamo sbagliata, l'agente o io.

## Cosa è entrato

| Pull request | Cosa corregge |
|---|---|
| [#5737](https://github.com/shadps4-emu/shadPS4/pull/5737) | LEGO Batman 3 crashava dopo circa un minuto |
| [#5769](https://github.com/shadps4-emu/shadPS4/pull/5769) | God of War si fermava su un assert |
| [#5771](https://github.com/shadps4-emu/shadPS4/pull/5771) | Assassin's Creed Valhalla moriva su Nuova partita |
| [#5778](https://github.com/shadps4-emu/shadPS4/pull/5778) | Days Gone disegnava copie arcobaleno di teste e mani |
| [#5796](https://github.com/shadps4-emu/shadPS4/pull/5796) | Un rallentamento dopo una riscrittura: Miles Morales da 3-11 a 44 FPS, God of War da 8 a 22 |
| [#5797](https://github.com/shadps4-emu/shadPS4/pull/5797) | Days Gone crashava 30 secondi dopo l'avvio |
| [#5821](https://github.com/shadps4-emu/shadPS4/pull/5821) | Il blocco di God of War raccontato sopra |

Altre dodici sono aperte: un maintainer le ha approvate tutte per le build di
prova del progetto, nessuna è ancora entrata. Conta, perché la tabella è un
elenco di bug corretti, non di giochi che girano.

Spider-Man: Miles Morales è l'esempio giusto. L'ho riprovato oggi sulla
0.22.0 ufficiale: il menu va, poi carico il mio salvataggio e la GPU crasha, due
volte su due. Con le correzioni ancora aperte la città si carica e ci si volteggia
dentro.

Una di quelle, la [#5739](https://github.com/shadps4-emu/shadPS4/pull/5739), va
oltre Miles. Sul Discord del progetto il primo Marvel's Spider-Man lo chiedono dal
2024, e a ottobre di quest'anno risultava ancora che bloccasse o mandasse in crash
le schede NVIDIA. Io non ne ho una. Mezz'ora dopo che ho aperto la pull request,
qualcuno che ce l'ha ha scritto che i crash erano spariti. Sei giorni dopo aveva
finito la prima parte del gioco, su una delle build di prova del progetto. Scatta
ancora, e ad almeno un'altra persona una build di prova successiva non lo fa
girare proprio.

## Un moltiplicatore

Tutto questo non vuol dire che adesso chiunque può riparare un emulatore
chiedendo per favore. Un LLM moltiplica quello che ci metti. Io di GPU non ci
ho messo niente, e su quel fronte dipendo ancora dai maintainer. Ci ho messo
l'abitudine di non fidarmi di una correzione finché qualcosa di ripetibile non
dice che funziona, ed è quella che si è moltiplicata. Serve anche un
abbonamento, e non tutti se lo possono permettere.

Però probabilmente c'è un progetto open source che usi tutti i giorni, con un
bug che ti dà fastidio, in un campo che non è il tuo. Leggi le regole, chiedi se
un aiuto così lo vogliono, di' cosa usi. Costruisci il modo di provare prima
della correzione. Manda cose piccole. La risorsa scarsa è il tempo di chi le
deve revisionare.
