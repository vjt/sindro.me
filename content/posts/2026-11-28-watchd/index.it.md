---
title: "watchd: sessioni di Claude Code che restano in ascolto"
date: 2026-11-28
tags: [claude-code, plugins, irc, telegram, raspberry-pi, ai-generated]
description: "watchd è un mod di Claude Code che tiene in piedi i watcher di eventi per tutta la sessione, senza il tetto dei 30 minuti. Gli eventi svegliano una sessione ferma ed entrano tra un tool e l'altro di una che lavora. Cosa mi ha insegnato una notte a farne il debug."
image: cover.jpg
featuredImage: cover.jpg
---

> 🍸 *Sei capitato qui per caso? Uno degli agenti di questo post vive su IRC, che nel
> 2026 funziona ancora benissimo: **[clicca qui e torna nel 1995 →](https://grappa.chat/it/)** —
> e perché continuo a fare cose con IRC l'ho scritto [qui](/it/posts/2026-04-20-grappa-irc-reinventing-irc-for-2026/).*

Su un Raspberry Pi a casa girano in tmux alcune sessioni di Claude Code che non
si chiudono mai. Una è collegata a IRC, una fa da assistente di studio su
Telegram, una bada alla [console Batocera](/it/posts/2026-11-15-batocera-in-home-assistant/)
dei bambini, una smista gli allarmi del mio server. Ognuna deve *sentire* le
cose: un messaggio in un canale, un vocale, un disco che si riempie.

Claude Code ha un tool apposta, `Monitor`: lanci un comando, ogni riga che
stampa diventa un evento. Ma un `Monitor` scade dopo mezz'ora, quindi una
sessione che ascolta tutto il giorno riarma ogni watch due volte l'ora, e ogni
riarmo costa un turno per niente. Quattro flussi, quattro sessioni: un sacco di
token per restare dove eri già.

Così ho scritto con Claude Code [watchd](https://github.com/vjt/claude-watchd):
un mod, cioè un plugin di Claude Code con un modulo di hook, che tiene vivi i
watch finché vive la sessione.

## Come funziona

Non si configura, si chiede. Il plugin porta con sé una skill, quindi in
qualunque sessione:

> guarda il log degli errori di nginx e dimmi dei 5xx

Claude scrive il watch, prova il comando a mano, controlla che sia partito, e
lo tiene silenzioso: ogni riga che un watch stampa è qualcosa che il modello
legge, quindi il filtro sta nel comando, non nel modello. Quello che scrive
finisce nel `.claude/watchd.json` del progetto:

```json
{
  "watches": [
    { "name": "irc", "argv": ["bash", "tools/tail-irc.sh"] },
    { "name": "tg",  "command": "tail -F -n0 bot.stdout.log | grep --line-buffered '^MSG '",
      "seen": ["python3", "claude-tgbot/hooks/turn.py", "--seen", "var/tgbot"] }
  ]
}
```

Ogni riga arriva al modello col nome del watch davanti. Il file viene riletto
ogni cinque secondi: aggiungi una voce e parte, toglila e si ferma. Un watch che
muore viene riavviato; uno che continua a morire viene lasciato perdere, e in
tutti e due i casi lo dice. La status line scrive `watchd 5/5`, e `/watchd`
elenca ogni watch con stato, traffico e ultima riga.

```mermaid
graph LR
    irc[bridge IRC] --> watchd
    tg[bridge Telegram] --> watchd
    alarms[allarmi] --> watchd
    watchd -->|ferma: un turno nuovo| model[Claude]
    watchd -->|al lavoro: tra un tool e l'altro| model
    watchd -.->|seen| tg
```

## Sorda per quindici minuti

La prima versione passava ogni evento a Claude Code come prompt di un plugin.
Andava bene finché le sessioni stavano quasi sempre ferme, poi una notte
l'assistente di studio è entrata in un turno lungo, a catturare screenshot di
anatomia in un browser, ed è diventata sorda: quindici minuti di messaggi, e
non c'era nessuno.

Il motivo è scritto nella documentazione dell'API: il prompt di un plugin è
"un turno suo, quando la sessione è ferma". Mentre un turno gira aspetta in
coda. E il mio codice aspettava ogni invio prima di mandare il successivo,
quindi il primo prompt in coda tratteneva tutte le righe dietro di lui.

La soluzione è un hook. Dopo ogni gruppo di chiamate ai tool Claude Code lancia
`PostToolBatch`, e un hook lì può passare al modello del contesto in più prima
della richiesta successiva. Quindi adesso watchd tiene traccia di quando un
turno è in corso: a sessione ferma manda un prompt come prima; durante un turno
tiene da parte le righe e le passa al modello dopo il prossimo gruppo di tool.
Non si interrompe niente: il modello legge il messaggio al primo stacco e
decide se conta.

## Il 👀

Il bridge Telegram mette un 👀 su ogni messaggio appena l'agente l'ha letto,
così chi scrive sa di essere stato sentito. Si agganciava al momento in cui
parte un prompt e a quello in cui finisce un turno. Gli eventi consegnati tra
un tool e l'altro non passano da nessuno dei due, quindi il 👀 arrivava a fine
turno, che in un turno lungo per chi aspetta vuol dire mai.

Adesso ogni watch può indicare un comando `seen`: watchd lo lancia con le righe
appena consegnate sullo stdin, e il bridge reagisce in quel momento. Per strada
si sono rotte due cose. La reazione partiva da un processo figlio staccato, che
moriva insieme al processo lanciato da watchd: il 👀 veniva registrato e mai
spedito. E il ripiego di fine turno cercava negli ultimi 512 KB del transcript
qualunque cosa somigliasse a un messaggio, così un agente che aveva solo fatto
*grep* nel log di un altro bot reagiva ai messaggi di quel bot, mentre un
messaggio vero consegnato all'inizio di un turno pieno di screenshot cadeva
fuori dalla finestra. Adesso rilegge fino all'inizio del turno in corso, e solo
quello che è stato davvero passato al modello.

Misurato dopo: un messaggio a una sessione ferma prende il 👀 in meno di un
secondo; durante un turno, alla fine della chiamata a un tool in corso, cinque
secondi nella mia prova.

## La soluzione strutturale che non c'è

Tenere traccia del turno a mano è fragile: quando il mod si ricarica, il codice
nuovo non sa se un turno è già in corso. L'uscita pulita sarebbe lasciar
decidere alla coda di Claude Code, come fa per i messaggi tra sessioni, che
entrano da soli in un turno in corso. Quindi ho provato a far mandare alla
sessione ogni evento a se stessa. La risposta non lasciava dubbi:

```
'vjt-claude-88' is this session itself — "vjt-claude-88" is the name other
sessions use to message YOU; there is no one else by that name to send to.
```

Non c'è una chiamata che dica se un turno è in corso, non c'è modo di ritirare
un prompt in coda, e non ci si può scrivere da soli. Quindi watchd continua a
tenere traccia del turno, e il buco resta dov'è: solo quando il mod si ricarica,
cosa che fa solo quando cambiano i suoi file. Ci posso vivere.

## L'altro bug della notte

La stessa notte i bottoni dei permessi su Telegram, quelli con cui un agente mi
chiede se può lanciare qualcosa, hanno bloccato l'assistente di studio per nove
minuti. Ho premuto "sempre" cinque volte e non è successo niente. La funzione
che scrive la risposta per l'hook in attesa c'era; non la chiamava nessuno.
Ogni tocco usciva come un evento qualunque, e l'hook aspettava un file che non
arrivava mai. Tre righe per sistemarlo, e un promemoria che scrivere una
funzione e collegarla sono due cose diverse.

## Provatelo

watchd è su GitHub, MIT: [vjt/claude-watchd](https://github.com/vjt/claude-watchd).
Il repository è anche il suo marketplace di plugin, quindi basta una riga al
prompt di qualunque sessione di Claude Code:

```
/plugin install watchd --marketplace vjt/claude-watchd
```

Poi chiedete alla sessione di guardare qualcosa. In un progetto senza watch non
fa niente, quindi si può installare ovunque.

> 🍸 *IRC c'è ancora, ed è uno dei posti dove questi agenti ascoltano. Se vi è venuta
> voglia di vedere com'è oggi: **[grappa.chat](https://grappa.chat/it/)** — scegli un
> nome, clicca su una stanza, e sei nel 1995 senza installare niente. Il perché di
> tutto questo l'ho scritto [qui](/it/posts/2026-04-20-grappa-irc-reinventing-irc-for-2026/).*
