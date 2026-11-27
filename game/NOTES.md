# AL OÍDO: notes

## How to test it

- **Scenes:** `title` (cover: Jugar/Enter, "Cómo jugar" → `howto`: rules + optional Gemini key field, Probar/Borrar, Volver/Esc) → `calibration` (mic test) → `debate` → `result` → `upgrade` → `debate`… `pause` over the debate.
- **One player candidate:** Tito Grandote (El Exagerado). Three rivals, one per debate.
- **Calibration:** "Activar micrófono" asks for the mic, then: 1.5 s quiet, 3.5 s speak a phrase, 3 s shout. Then the test: the 8 orders light up when heard, with the transcript; "Calibrar de nuevo" repeats it. With the mic already on, it opens on the test. "Usar teclado" / "Comenzar debate" / Enter go to the debate; Esc goes back. Mic errors (permission, no mic, mic busy, no speech service) are shown in words; the debate also has an "Activar micrófono" button at the bottom while the mic is off.
- **Debate:** each round runs moderator question (3.5 s), rival answer (3.5 s), your turn (7 s, 10 with the upgrade), then the audience (2 s). Orders: voice ("ataca", "defiende", "promete", "evade", "cambia de tema", "sonríe", "cita datos", "calma", plus synonyms), keys 1-8, or the buttons in the centre. 2 orders per turn (3 with the upgrade). Orders spoken from the question on are saved and run when the turn opens; a voice order landing up to 1.5 s after the clock still counts. The line under the voice meter says what was heard, saved or refused. Shift held means shouting. P/Esc pauses.
- **Layout:** meters top left (ids via bars), rival approval top right, question box centre top with the moderator, speech bubbles left/right, whisper panel centre (`SUSÚRRALE AL OÍDO`, timer ring to its right), voice energy bar under it, audience row at the bottom (`fan-*`). Sprites: `player`, `rival`, `podium-*`, `moderator`, `live`.
- **Debug controls** (backquote key, or `cheat` in play):
  - `screen <name>`: go to any scene
  - `debate <1-3>`: start debate n of a new campaign
  - `round <1-4>`: jump to round n
  - `win` / `lose`: end the debate now
  - `chaos`: Descontrol to 99
- `inspect` reports the run: meters, stances promised, pending exposures, highlights.

## Map

- `main.ts`: boot (the design's BootScene): art, sounds, scenes.
- `ai/Gemini.ts`: optional live lines from Gemini (player's own free key, saved as `geminiKey`); the scripted line shows first and is swapped when Gemini answers (4 s timeout). Rules never depend on it.
- `scenes/HowTo.ts`: the how-to-play screen.
- `voice/VoiceInput.ts`: recognizer restarts itself (backoff, `keepVoice()` each debate step); network drops retry, then on-device after 3 in a row. Web Speech API (es-PE), synonym parser (self-checked at load), command queue drained each step.
- `voice/AudioAnalyzer.ts`: getUserMedia + AnalyserNode: RMS level, autocorrelation pitch (self-checked), calibration values, energy 0..1.
- `DebateEngine.ts`: every rule: meters, command effects, question grading (ideal/ok/disaster), contradiction memory, rival turn, chaos, campaign, upgrades.
- `Candidate.ts`: personalities (how each bends an order) and the rival's state machine (confiado/parejo/acorralado × archetype weights).
- `data/*.json`: questions (8, 2 per topic), contradiction pairs, candidates and rivals, every spoken line.
- `art.ts`: painted studio, candidates (3 frames: still/talking/stressed), moderator, podium, audience (neutral/cheer/boo), synth sounds.
- The rivals are caricatures with satirical nicknames; the cover carries a parody disclaimer. No country is named.
- Effects: vfx-party (confetti, star burst, fireworks), transition (iris, wipe, fade), camera flashes, shake/flash/zoom punch, typewriter questions, round banners.
- `scenes/`: Title (cover), Calibration, Debate, Result, Upgrade, Pause.

## Missing or simplified

- Gemini: tested only without a real key here; the key lives in the player's browser (localStorage).

- The final mode with two moderators and rule changes is not built.
- "Un comando nuevo" as an upgrade is "Tercer susurro" (a third order per turn); all 8 commands are open from the start.
- Tested headless only: real speech recognition and a real microphone need Chrome/Edge over HTTPS or localhost and have not been played here.
- Contradiction memory lasts the whole campaign (3 debates), not just one debate.
- Art and sound are painted/synthesised in code (the user chose that over the crew).
