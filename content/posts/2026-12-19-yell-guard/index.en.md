---
title: "The console that hears them yell"
date: 2026-12-19
draft: true
tags: [home-assistant, batocera, dualsense, linux-kernel, wayland, claude-code, ai-generated]
description: "ha-batocera now listens: a DualSense's microphone hears when the kids yell, and a triangle comes up on the TV. Together with breaks and a daily limit announced from the TV, it is how I try to keep Super Mario in check. Inside: the pad's audio protocol, a kernel patch, a pure-Python Wayland overlay, and an agent I built it all with by talking."
image: triangle.jpg
featuredImage: triangle.jpg
---

With the kids and Super Mario there are two problems: how long they play, and
how loud they yell at each other while they do. For the first one **joker**,
the console under our TV, already has rules: a break after a stretch of play,
a daily limit, and a voice from the TV that says so a few minutes before the
game stops. As of today it also has an ear: the microphone of a DualSense
lying near them. When the room stays above a threshold for 8 seconds out of
12, a yellow triangle comes up over the game. For now it only warns; freezing
the game comes later.

It all lives in [ha-batocera](https://github.com/vjt/ha-batocera), my Home
Assistant integration for [Batocera](https://batocera.org), and the point is
that the console is the one saying it: right away, every time, the same way.
To listen to the pad we had to patch the kernel, and we did it by talking:
me on the phone, through [pavarotti](https://github.com/vjt/pavarotti)'s voice
page, and a Claude Code agent that lives on a Raspberry Pi and looks after
the console. Between one silly thing and the next we are building an
ecosystem, and it is great fun.

From here down it goes one layer at a time: the rules, the ear, the numbers,
the pad, the kernel, the triangle, Home Assistant, and how the day went.

## Playtime

The [ha-batocera post](/posts/2026-11-15-batocera-in-home-assistant/) covered
the first limits: a daily cap, a window of allowed hours, a manual lock.
Breaks came since. You set a play block and a break, in minutes: once the
block has been played in a row, the console locks for the length of the
break, and a game launched meanwhile is stopped as soon as it starts. Short
pauses between games don't reset the count; one as long as the break does.
An admin can start a break by hand, end it early, or start today's playtime
over. The page says BREAK UNTIL 15:30, or GAME OVER.

And the console talks. Pick one of Home Assistant's text-to-speech engines in
the integration's options; Home Assistant has it say the sentence, sends the
MP3 to the console over MQTT, and the daemon plays it with `ffmpeg` over the
game's sound. Mine is a [Piper](https://github.com/rhasspy/piper) voice,
`en_US-ryan`, through the
[Wyoming](https://www.home-assistant.io/integrations/wyoming/) integration.
The sentences:

| When | What it says |
|------|--------------|
| before the end | "10 minutes left. Then it is time for a break of 2 hours." |
| the game is stopped | "Time is up. 2 hours of break now. You can play again at 3 30." |
| a game launched while locked | "No games now. You can play again at 3 30." |

With a few minutes' notice the end never comes as a surprise, and there is
nobody to bargain with.

## The ear

The DualSense has a microphone. A spare pad, the grey one, lies near the kids
and listens. Every second the console measures its loudness (RMS, in dBFS)
and keeps the last 12. When 8 of those 12 seconds are above the threshold,
-25 dBFS by default, that's a yell:

- the triangle comes up over the game, for 6 seconds;
- Home Assistant counts it and fires a `batocera_yell` event, with the levels
  of those seconds, for an automation to use (a phone notification, say);
- the console goes deaf for 30 seconds, and also while it is speaking itself,
  so it doesn't hear its own voice.

One shout isn't enough: a shout is fine, a room that stays that loud
isn't.

**Audio never leaves the console, and is never stored.** The process that
reads the pad decodes the audio and works out its loudness; outside of it only
numbers exist, one line a second in a log, to tune the threshold with.

## The numbers

First readings: a quiet room around -55 dBFS, peaks of -2.5 dBFS when
yelling. Then half an hour of the kids playing Mario Party, measured in
one-second windows:

| | dBFS |
|---|---|
| median | -53.3 |
| 95th percentile | -24.9 |
| 99th percentile | -19.8 |
| max | -15.2 |

Never more than 4 seconds in a row above -25. Hence the 8-out-of-12 rule:
run over that half hour, it never fires. The threshold is a slider in Home
Assistant, -40 to -10 dBFS; lower is more sensitive.

We did a dry run in the afternoon, on a real pad, with the kids playing. Then
I walked into the room, yelled myself, and up came the triangle.

It's cheap: the daemon takes 0.5 % of a CPU, the pad's reader 1.3 %. The
pad's battery went from 100 to 95 % in 17 minutes of listening.

## The pad, up close

Over Bluetooth the DualSense sends its microphone inside the same HID reports
as its buttons, but only when asked. Output report 0x32 turns it on: an
"audio control" packet with one flags byte, 0x03 on, 0x02 off. The reader
sends it again every 2 seconds, since others have seen the stream stop by
itself after 7-15 seconds.

The audio comes in input report 0x31, the buttons' own: the low nibble of the
second byte says 1 for the pad's state, 2 for the microphone. Then a frame
counter, one 71-byte [Opus](https://opus-codec.org/) packet (CELT, 10
milliseconds) and a CRC-32. About a hundred frames a second, decoded to 48 kHz
mono by `libopus`, which Batocera already ships, called from Python through
`ctypes`.

None of this was discovered here: it had been mapped already by
[dualsensectl](https://github.com/nowrep/dualsensectl),
[DS5Dongle](https://github.com/awalol/DS5Dongle),
[dualsense-linux-tools](https://github.com/lorek123/dualsense-linux-tools) and
[dualwave](https://github.com/jpbjesus/dualwave).
[PROTOCOL.md](https://github.com/vjt/dualsense-mic/blob/master/docs/PROTOCOL.md)
says which fact came from whom, and what we measured on joker.

## The kernel

Here's the catch. The `hid-playstation` driver reads every 0x31 report as the
pad's state, so the Opus bytes turn into stick and button positions: phantom
input. And since bit 2 of the third buttons byte is the mute button, every so
often the driver "sees it pressed" and mutes the microphone, LED and all.
Measured on joker with the stock driver: one second of audio, then silence
and mute on.

The fix already existed. Du Yijie sent it to linux-input on November 25th,
[v2 of "HID: playstation: ignore DualSense Bluetooth microphone
reports"](https://lore.kernel.org/linux-input/SY8PR01MB9299DCC08E94B1569D076B62D1432@SY8PR01MB9299.ausprd01.prod.outlook.com/),
after reporting it on [Red Hat's Bugzilla](https://bugzilla.redhat.com/show_bug.cgi?id=2554570):
the driver looks at the byte after the report id and, if it's audio, ignores
it. hidraw still gets the frame, evdev doesn't. Thank you, Du Yijie.

Ours sits on top of his and is small: a module parameter,
`ignore_mic_mute_button`, off by default. With it on, the mute button does
nothing and the LED stays off. The daemon turns it on only while a microphone
is listening, and puts the old value back when it stops.
[dualsense-mic](https://github.com/vjt/dualsense-mic) keeps the series one
commit at a time: Linux 7.3.9's file, Batocera's two patches, Du Yijie's,
ours, plus the reader and two measuring tools.

Two bits of paranoia, both in the daemon:

- **It turns a microphone on only with proof of the driver**, that is, when
  that parameter exists. No trying it out: under the stock driver, the try
  itself is the phantom input. Without proof, Home Assistant shows a repair,
  "the microphone stays off".
- **It leaves alone a pad someone else is reading.** SDL reads the pad
  through hidraw on its own, and an emulator using it would take the audio
  for button presses. If another process has the pad's hidraw open, that pad
  doesn't listen: it's `busy` until the other one lets go.

On joker the patched module runs loaded by hand, and the pads stayed
connected. The kernel, a 7.3.9 built the way Batocera builds it, is already
rebuilt with both patches: I'll reboot into it when someone is home, because a
console that doesn't come back up is not something I can fix from outside. The
plan is to offer the patches to Batocera first, in its `linux_patches`, then
to the mainline kernel. If Batocera doesn't want the mute parameter, fine:
without it the mute button mutes, and Home Assistant shows the pad as
`muted`.

## The triangle

The triangle has to sit on top of a fullscreen game. Batocera's desktop is
Wayland ([labwc](https://labwc.github.io/)), and `overlay.py` speaks the
Wayland wire protocol straight on the compositor's socket, in pure Python:
`socket`, `struct`, `mmap`, a `memfd` for the pixels, handed to the
compositor with `SCM_RIGHTS`. No `libwayland`, no binaries. It asks for a
[wlr layer-shell](https://gitlab.freedesktop.org/wlroots/wlr-protocols/-/blob/master/unstable/wlr-layer-shell-unstable-v1.xml)
surface on the overlay layer, the one above fullscreen, with an empty input
region: it takes no keys, pad or pointer, and the game never notices. Drawing
is done in horizontal spans, no per-pixel loop.

Why this way: ha-batocera is public, it has to run on any architecture, and
Batocera has no compiler. One binary per architecture in a public repo, no.
`ctypes` over `libwayland`, with the protocol tables rebuilt by hand, means a
mistake is a segfault; in pure Python a mistake is an exception.

![New Super Mario Bros. Wii in Dolphin on joker, no triangle: Peach's party, before Bowser Jr. and the Koopalings crash it](/posts/2026-12-19-yell-guard/nsmbwii.jpg)

At the top of the post is the same game, in
[Dolphin](https://github.com/dolphin-emu/dolphin), with the triangle over it.

## Home Assistant

As with the limits, Home Assistant decides and the console obeys. Over one
MQTT topic it tells the console which pads to listen to, the threshold and
the window; the console measures, draws the triangle and says when it heard a
yell. The rest is Home Assistant's:

- `switch.<console>_microphone`, the toggle; each pad's state and battery in
  its attributes;
- `number.<console>_yell_threshold`, the threshold slider;
- `sensor.<console>_yells_today`, today's yells, and when the last one was;
- `button.<console>_reset_yells`, the count back to zero;
- in the options, "Listening pads": which DualSense pads listen, among those
  the console has seen.

![The console's page in Home Assistant: the Microphone toggle and Reset yells next to the play controls, Yells today among the sensors, the Yell threshold slider at -25 dBFS under the limits](/posts/2026-12-19-yell-guard/ha-controls.jpg)

All of it off until an admin turns it on, and only an admin can change it, as
with the limits. There are honest limits too, and the README spells them
out: a pad muted, moved away or switched off hears nothing, and the console
doesn't prevent that, it shows it; for now only the DualSense on Bluetooth
works, and only with a patched driver.

The daemon half is [PR #38](https://github.com/vjt/ha-batocera/pull/38), the
Home Assistant half [PR #39](https://github.com/vjt/ha-batocera/pull/39): both
are in [0.15.0](https://github.com/vjt/ha-batocera/releases/tag/v0.15.0).

## How the day went

At 11:35 I sent a voice note from pavarotti's page: measure how loud the kids
yell, with the pad's microphone. pavarotti is how I talk to my agents from the
phone: one web page per session, [whisper.cpp](https://github.com/ggml-org/whisper.cpp)
transcribes at home, the session answers, Piper reads the answer out loud. On
the other end was joker's agent, a [Claude Code](https://claude.com/claude-code)
session in tmux on a Raspberry Pi.

By noon we had the protocol, the phantom input, Du Yijie's patch, the patched
module on joker and the first readings. Around 12:15 dualsense-mic went
public. Then the half hour of Mario Party. In the afternoon design, plan,
implementation and reviews, done by subagents, with me making the calls. The
dry run, my yell, and at 18:00 the daemon's PR was merged.

The pieces, all public:

- [ha-batocera](https://github.com/vjt/ha-batocera): the integration, the
  console inside Home Assistant;
- [dualsense-mic](https://github.com/vjt/dualsense-mic): the driver patches,
  the reader, the protocol;
- [pavarotti](https://github.com/vjt/pavarotti): the voice, from the phone to
  the agents and back;
- [claude-tgbot](https://github.com/vjt/claude-tgbot): the same agent on
  Telegram;
- [watchd](/posts/2026-11-28-watchd/): how a session keeps listening for
  messages all day;
- [batocera-skill](https://github.com/vjt/batocera-skill): Batocera's traps,
  written down for the agent;
- [claude-ha](/posts/2026-11-28-claude-ha/): my Home Assistant in git, run
  by Claude Code.

## What comes next

The second phase is designed, not built yet. A mode where the console doesn't
just warn: a couple of spoken warnings, then the game frozen, never quit (a
SIGSTOP to the emulator and a SIGCONT at the end), for a time that grows with
every repeat, with a countdown over the game. Frozen minutes don't count as
play, and the count starts over at midnight.

And an idea, only that for now: the pad's accelerometer, to notice a kid who
stands up and jumps instead of sitting down.
