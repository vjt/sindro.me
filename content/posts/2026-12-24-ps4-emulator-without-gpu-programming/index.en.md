---
title: "How I contributed to a PlayStation 4 emulator without knowing GPU programming"
date: 2026-12-24
tags: [shadps4, emulation, open-source, claude-code, renderdoc, testing, ai-generated]
description: "Seven pull requests of mine are in shadPS4 0.22.0, and I don't know a thing about GPUs. What made it possible: asking first, a test rig an LLM can drive by itself, small changes, and a handful of instructions."
image: cover.jpg
featuredImage: cover.jpg
---

![A robot marionette plays with a gamepad among its work tools, while a spiral of numbers opens beside it and a person above holds the strings](/posts/2026-12-24-ps4-emulator-without-gpu-programming/cover.jpg)

[shadPS4](https://github.com/shadps4-emu/shadPS4) is an open source PlayStation 4
emulator. Version 0.22.0 came out yesterday with seven pull requests of mine
in it. Put together they add 28 lines and remove 5. The code was written by
Claude, and I don't know GPU programming: not a line of it, not a concept.

I am a software engineer though, and that was the half I could bring. The other
half can be rented by the month.

## Ask first

Before sending anything I read the project's
[contributing notes](https://github.com/shadps4-emu/shadPS4/blob/main/CONTRIBUTING.md),
which have a section on AI: read all of it, it's short. Undisclosed AI use can
get you banned, and rightly so. Then I went on their Discord and asked: I'm a
software engineer, not a GPU programmer, I know how to work with an LLM, can I
contribute that way?

The answer was yes, as long as it wasn't two thousand lines of slop and the
descriptions were written by hand. So every pull request of mine says that
Claude made the change and that I only tested it, and all but one add fewer
than a hundred lines. The descriptions are written by hand too. Four hands:
two are mine, two are the robot's.

## Eyes and hands

An LLM that can only read code guesses. To stop guessing it has to run the
game, reach the broken scene, look at it, and do it again after the fix. That
takes a rig, and ours is on the mini PC under the TV:

- **Launch.** A script starts a game with any build of the emulator, with the
  same configuration as when we play, and keeps the log.
- **Hands.** A virtual keyboard, at kernel level. For some games I explained
  what to press and when. For others the agent worked it out: press a button,
  take a screenshot, look at it, decide what comes next. Once it knows the way,
  the way becomes a script, and nobody has to find it again.
- **Eyes.** Screenshots and video. "The character flickers" is an opinion;
  "its brightness jumps in 1588 frames out of 2217" is a number, and after the
  fix it was 0 out of 2129.
- **A microscope.** [RenderDoc](https://renderdoc.org/) records everything the
  GPU does in one frame. Clicking around in it takes someone who knows what
  they are looking at. The agent drives it from Python instead, with about
  forty small scripts, one per question: which passes are in this frame, what
  is bound to this draw, which test threw this pixel away.

When something breaks, the agent launches the game, gets to the scene,
captures the frame and queries it. I follow from my phone.

![God of War, the same moment without and with the fix: on the left copies of the falling tree's branches stay in the sky](/posts/2026-12-24-ps4-emulator-without-gpu-programming/sky-before-after.jpg)

This is God of War, without and with
[one of the fixes still open](https://github.com/shadps4-emu/shadPS4/pull/5798). The
branches of a falling tree stayed printed in the sky. The game wipes a mask
once per frame, the emulator never carried the wipe over to the GPU's copy,
and the sky was not drawn where the old mask said something stood in front.
I would not have found that by myself.

## The part I did know

One command runs nine games, in about half an hour. Three are driven to a known
scene, six only have to stay up for two minutes; it logs the frame rate, counts
the asserts, takes the shots and puts the saves back as they were. Every build goes through it before anyone plays on it, and
gets compared with the one before.

It is ordinary software engineering, and it's what lets me send code I can't
fully judge. "It works on this game" is easy. "It works on this game and the
other eight are the same as yesterday" is what a maintainer needs.

The fix I like best has no GPU in it: God of War stopped dead, with the audio still
going. The agent attached a debugger to the hung process and found a thread
asleep on a lock that was free: the wakeup had been lost. It wrote a stress
test for that lock alone, which hung 20 times out of 20. With the fix, 0 out
of 20. [The fix is two lines](https://github.com/shadps4-emu/shadPS4/pull/5821).

## What I can judge, and what I can't

I look at the code before it goes out, and with my experience I can more or
less tell whether a change makes sense. What I can't do is reason about its
side effects or about GPU internals, and I [told the maintainers so](https://github.com/shadps4-emu/shadPS4/pull/5826):

> I look at the code before submitting it and I ensure it's not 2k lines of
> slop - but ultimately I lack the skills to properly review it so that's where
> I lean on you.

That is in a thread where a maintainer had just turned down a size threshold
in one of my fixes: a heuristic, where a proper check was possible. The
maintainer was right. The threshold went away, the fix got better, and the lesson went
into the agent's instructions, so it holds for every fix after that one.

## The instructions

This is what the agent reads at the start of every session, minus the
swearing:

```markdown
- Measure before you diagnose. No cause without a measurement; a hypothesis
  is labelled as a hypothesis.
- Fix the root cause. No thresholds, magic sizes, per-game cases, "good enough
  below X". If the cause is not understood, keep measuring.
- One logical change per commit. No big comments in the code.
- Compare the same scene with the same settings, before and after.
- Run the whole regression on every build, then look at the screenshots:
  a black world still passes.
- Never report a result you have not run and captured. If a test failed or
  was skipped, say so.
- A small anomaly is the signature of something. Find out of what.
- Write measurements to a file as you go: the context gets cleared, the file
  stays.
- To maintainers: conclusion first, then the evidence, nothing else. They know
  their code better than you do.
- Formatter and CI green before touching a pull request.
```

Almost every line is there because the agent, or I, got it wrong once.

## What went in

| Pull request | What it fixes |
|---|---|
| [#5737](https://github.com/shadps4-emu/shadPS4/pull/5737) | LEGO Batman 3 crashed after about a minute |
| [#5769](https://github.com/shadps4-emu/shadPS4/pull/5769) | God of War stopped on an assert |
| [#5771](https://github.com/shadps4-emu/shadPS4/pull/5771) | Assassin's Creed Valhalla died on New Game |
| [#5778](https://github.com/shadps4-emu/shadPS4/pull/5778) | Days Gone drew rainbow copies of heads and hands |
| [#5796](https://github.com/shadps4-emu/shadPS4/pull/5796) | A slowdown after a rewrite: Miles Morales from 3-11 to 44 FPS, God of War from 8 to 22 |
| [#5797](https://github.com/shadps4-emu/shadPS4/pull/5797) | Days Gone crashed 30 seconds after boot |
| [#5821](https://github.com/shadps4-emu/shadPS4/pull/5821) | The God of War freeze above |

Twelve more are open: a maintainer has approved each of them for the project's
test builds, none has been merged yet. That matters, because the table is a list
of bugs fixed, not of games that run.

Spider-Man: Miles Morales is the case in point. I tried it again today on the
official 0.22.0: the menu is fine, then I load my save and the GPU crashes,
twice out of two. With the open fixes the city loads and I can swing through it.

One of those, [#5739](https://github.com/shadps4-emu/shadPS4/pull/5739), goes
beyond Miles. On the project's Discord people have been asking for the first
Marvel's Spider-Man since 2024, and this October it was still reported to hang or
crash NVIDIA cards. I don't own one. Half an hour after I opened the pull request,
somebody who does wrote that the crashes were gone. Six days later they had
finished the first part of the game, on one of the project's test builds. It still
stutters, and for at least one other person a later test build doesn't run it at
all.

## A multiplier

None of this means that anyone can now fix an emulator by asking nicely. An
LLM multiplies what you bring. I brought no GPU knowledge, and on that front I
still depend on the maintainers. I did bring the habit of not trusting a fix
until something repeatable says it works, and that is what got multiplied.
It also takes a subscription, and not everyone can pay for one.

But there is probably an open source project you use every day, with a bug
that annoys you, in a field that isn't yours. Read its rules, ask whether they
want this kind of help, say what you use. Build the way to test before the
fix. Send small things. The scarce resource is the time of whoever has to
review them.
