---
title: "claude-ha: tutto il mio Home Assistant in git, guidato da Claude Code"
date: 2026-11-28
tags: [home-assistant, claude-code, git, ai-generated]
description: "Da aprile Claude Code gestisce il mio Home Assistant da un repository git: modifica in locale, push con tar via SSH, pull di quello che ha cambiato la UI. Oggi il metodo è pubblico."
image: cover.jpg
featuredImage: cover.jpg
---

Adesso tutti vogliono gestire Home Assistant con un agente AI, e i setup che
vedo in giro sono torri: un'app dentro HA, un server MCP, job di sync, un git
push notturno. Il mio da aprile è noioso, ed è proprio quello il punto.

Tutta la configurazione sta in un repository git sulla mia macchina. Claude
Code modifica file normali coi suoi strumenti di sempre, `push.sh` li manda a
Home Assistant OS con `tar` via SSH e lancia `ha core check`, poi un reload
mirato. `pull.sh` riporta indietro quello che ho cambiato dalla UI, file per
file, a tre vie, e un file cambiato da tutte e due le parti ferma il push
invece di buttare via la modifica di qualcuno. I registry passano dall'API
WebSocket. Le credenziali restano fuori da git grazie a un clean filter. Dentro
Home Assistant non si installa niente.

**[vjt/claude-ha su GitHub →](https://github.com/vjt/claude-ha)**

## Per chi è

Rispetto alle alternative, la differenza sta nel setup e in chi presuppone. Il
setup sono tre cose che conosci già: git, SSH, un token. Nessuna app da tenere
aggiornata dentro HA, nessuna integrazione coi suoi permessi, nessun demone di
sync. E presuppone un sistemista che sa quello che fa, perché all'agente dà
root sull'host. Da lì viene il potere: l'agente lavora con la stessa shell che
useresti tu, la CLI `ha`, i log, i backup, il core stesso. Lo stesso accesso è
il rischio: un comando sbagliato su quella shell fa danni che nessuna modifica
allo YAML può fare. È roba per power user. Se root sull'host di HA ti mette
ansia, le opzioni dentro HA elencate nel README sono la scelta giusta.

## Cosa hanno insegnato otto mesi

Circa 175 commit sulla mia casa sono finiti in `CLAUDE.md` e in `docs/`, ed è
quella la parte da rubare:

- **Ogni modifica è un commit**: un diff prima che arrivi in casa, un messaggio
  che dice perché, `git revert` quando era sbagliata.
- **Il recorder**: come cresce, come leggere lo storico, come recuperare dai
  backup lo storico più vecchio della retention.
- **Chirurgia su `.storage`**: l'unico modo sicuro di modificare a mano lo
  stato interno di HA: core fermo, backup, modifica, avvio. Uno strumento che
  vive dentro il core non può fermare il core in cui gira.
- **Orfani nei registry**: un'automazione cancellata resta nel registry con le
  sue etichette, e un orfano può girare di nascosto un interruttore che ci si
  appoggia.

## La parte onesta

Root sull'host vuol dire la porta 22222, il server SSH che Home Assistant OS
documenta [per gli sviluppatori](https://contributors.home-assistant.io/os/operating-system/debugging/),
solo a chiave, e il README cita quella pagina invece di girarla a suo favore.
Versiona lo YAML, non quello che la UI salva in `.storage`. I push non sono
atomici: il check gira quando i file sono già su disco. Il README elenca tutto,
accanto alle alternative (l'app Git pull, Studio Code Server, le integrazioni
MCP), ognuna descritta dalla sua documentazione.

## Provalo

```bash
git clone https://github.com/vjt/claude-ha mio-ha && cd mio-ha
git remote rename origin upstream   # la tua config non va mai in pubblico
claude                              # poi: /ha-setup
```

La skill `ha-setup` ti porta da zero al primo commit: chiave SSH, token, filtro
di redazione, primo pull. Tieni il tuo clone **privato**: è la mappa di casa
tua. La mia config adesso ci sta sopra come repository privato, e il metodo lo
prende da upstream con un merge. MIT, su [GitHub](https://github.com/vjt/claude-ha).
