import { game } from '../engine.js';
import { FAN_H, FAN_IDLE, FAN_KINDS, FAN_W, PORTRAIT_H, pose } from '../art.js';
import { DEBATES, ROUNDS, endRound, finishDebate, maxCommands, nerves, playerCommand, question, rivalTurn, run, silence, startDebate, topicName, turnTime, voicePressure, type Note } from '../DebateEngine.js';
import { geminiLine, geminiOn } from '../ai/Gemini.js';
import { calib, energy, micProblem, micReady, sample, startMic } from '../voice/AudioAnalyzer.js';
import { clearCommands, COMMAND_NAMES, COMMANDS, keepVoice, lastHeard, queuedCommands, startVoice, takeCommands, voiceProblem, voiceStatus, type Command } from '../voice/VoiceInput.js';

/**
 * The debate: four rounds, each the moderator's question, the rival's answer, then your turn to whisper up to two
 * orders (voice or keys 1-8; Shift held is shouting), then the audience's reaction. The rules are DebateEngine's;
 * this scene times the phases and shows them.
 */
const INTRO_S = 2.5, QUESTION_S = 3.5, RIVAL_S = 3.5, LINGER_S = 2.2, REACT_S = 2, TALK_S = 1.8;
const VOICE_GRACE_S = 1.5;             // speech is recognised late: an order landing just after the clock still counts
const BANNER_S = 1.7;
const TICK_S = 0.35;                   // how much of the tick file plays each second of the countdown
const NOTE_ROWS = 3, NOTE_GAP = 32;    // floating messages stack in rows, never on top of each other
const KEY_ENERGY = 0.45;                 // a keyed order without a microphone: a normal voice
const ENERGY_MEMORY = 0.6;               // per second the remembered peak fades: speech arrives after it was loud
const NERVOUS_PITCH = 1.4, NERVOUS_S = 1.5;
const PLAYER_X = 230, RIVAL_X = 1050, PERSON_Y = 410, PODIUM_Y = 572;
const BOX_Y = 140, BOX_H = 120, BUBBLE_W = 370, Q_X = 400, Q_W = 480;
const FANS = 25, FAN_Y = 690, FAN_FPS = 4, EMOTE_H = 36, EMOTE_STEP_S = 0.06;
const MOD_H = 100;                     // the moderator's picture beside the question

type Phase = 'intro' | 'question' | 'rival' | 'player' | 'linger' | 'react' | 'done';

/** Breaks text into lines of at most `max` characters, at spaces. */
export function wrap(text: string, max: number): string {
    const out: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
        if (line && (line + ' ' + word).length > max) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    if (line) out.push(line);
    return out.join('\n');
}

export const Debate = {
    name: 'debate',
    enter(): void {
        const W = game.screen.width, H = game.screen.height;
        startDebate();
        clearCommands();
        game.background.picture('studio', 'cover');
        game.ui.pauseButton();
        game.ui.muteButton();

        // ---- The meters, top left, and the rival's approval, top right.
        const meterRow = (label: string, y: number, color: string, value: number, zones?: { above: number; fill: string; pulse: number }[]) => {
            game.text(label, 20, y, { size: 17, font: 'sans-bold', align: 'left', color: '#ffffff', stroke: { color: '#000000', width: 3 } });
            return game.bars.create({ anchor: 'top-left', x: 150, y: y - 10, width: 230, height: 20, max: 100, value, fill: color, label: '{value}', ...(zones ? { zones } : {}) });
        };
        const bApproval = meterRow('Aprobación', 24, '#2ecc71', run.approval);
        const bCoherence = meterRow('Coherencia', 50, '#3498db', run.coherence);
        const bCred = meterRow('Credibilidad', 76, '#f1c40f', run.cred);
        const bChaos = meterRow('Descontrol', 102, '#e67e22', run.chaos, [{ above: 0.75, fill: '#e74c3c', pulse: 3 }]);
        game.text(`${run.rival.name} · ${run.rival.archetype}`, W - 20, 100, { size: 17, font: 'sans-bold', align: 'right', color: '#ffffff', stroke: { color: '#000000', width: 3 } });
        const bRival = game.bars.create({ anchor: 'top-right', x: -20, y: 112, width: 260, height: 20, max: 100, value: run.rivalApproval, fill: '#e74c3c', label: 'Aprobación {value}' });
        const header = game.text('', W / 2, 26, { size: 22, font: 'sans-bold', color: '#f1c40f', stroke: { color: '#000000', width: 3 } });
        game.spawn({ id: 'live', texture: 'live', x: W / 2, y: 66, layer: 'front' });

        // ---- The stage.
        const me = game.spawn({ id: 'player', texture: `cand-${run.candidate.id}`, x: PLAYER_X, y: PERSON_Y, height: PORTRAIT_H, layer: 'world', z: 1 });
        const rival = game.spawn({ id: 'rival', texture: `rival-${run.rival.id}`, x: RIVAL_X, y: PERSON_Y, height: PORTRAIT_H, layer: 'world', z: 1 });
        game.spawn({ id: 'podium-player', texture: 'podium', x: PLAYER_X, y: PODIUM_Y, layer: 'world', z: 2 });
        game.spawn({ id: 'podium-rival', texture: 'podium', x: RIVAL_X, y: PODIUM_Y, layer: 'world', z: 2 });
        game.text(run.candidate.name, PLAYER_X, PODIUM_Y + 2, { size: run.candidate.name.length > 16 ? 14 : 18, font: 'sans-bold', color: '#ffffff' });
        game.text(run.rival.name, RIVAL_X, PODIUM_Y + 2, { size: run.rival.name.length > 16 ? 14 : 18, font: 'sans-bold', color: '#ffffff' });
        game.spawn({ id: 'moderator', texture: 'moderator', x: Q_X + 40, y: BOX_Y + 62, layer: 'front', z: 2, height: MOD_H });
        const fans = Array.from({ length: FANS }, (_, i) => game.spawn({ id: 'fan', texture: `fan${i % FAN_KINDS}`, frame: FAN_IDLE[0], x: FAN_W / 2 + i * (W - FAN_W) / (FANS - 1), y: FAN_Y + (i % 2) * 8, layer: 'front', z: 5 + (i % 2) }));
        // The audience's reaction: an emote over every head for a moment.
        const react = (happy: boolean): void => fans.forEach((f, i) => {
            // The sheet pops the bubble open over 4 frames; the face is the last.
            const delay = (i % 5) * 0.05;
            const e = game.spawn({ id: 'emote', texture: happy ? 'emote-happy' : 'emote-angry', x: f.x, y: f.y - FAN_H, layer: 'front', z: 7, height: EMOTE_H, alpha: 0 });
            for (let k = 0; k < 4; k++) game.after(delay + k * EMOTE_STEP_S, () => { e.alpha = 1; e.setFrame(k); });
            game.after(REACT_S, () => e.kill());
        });

        // ---- The boxes: the moderator's question (centre) and each candidate's speech bubble.
        const fx = game.graphics({ layer: 'front' });
        const qText = game.text('', Q_X + 260, BOX_Y + BOX_H / 2, { size: 19, font: 'sans-bold', color: '#1b1b1b' });
        const myText = game.text('', 20 + BUBBLE_W / 2, BOX_Y + BOX_H / 2, { size: 18, color: '#1b1b1b' });
        const rivalText = game.text('', W - 20 - BUBBLE_W / 2, BOX_Y + BOX_H / 2, { size: 18, color: '#1b1b1b' });
        const drawBoxes = (): void => {
            fx.clear();
            fx.draw(ctx => {
                ctx.fillStyle = '#fdfefe'; ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.roundRect(Q_X, BOX_Y, Q_W, BOX_H, 14); ctx.fill(); ctx.stroke();
                for (const [text, x, tailX] of [[myText.text, 20, PLAYER_X], [rivalText.text, W - 20 - BUBBLE_W, RIVAL_X]] as const) {
                    if (!text) continue;
                    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.roundRect(x, BOX_Y, BUBBLE_W, BOX_H, 18); ctx.fill(); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(tailX - 14, BOX_Y + BOX_H - 2); ctx.lineTo(tailX, BOX_Y + BOX_H + 26); ctx.lineTo(tailX + 14, BOX_Y + BOX_H - 2); ctx.closePath(); ctx.fill();
                }
            });
        };
        // Each bubble counts what it shows, so an answer that arrives after the bubble moved on is dropped.
        let clock = 0, myLine = '', rivalLine = '', mySeq = 0, rivalSeq = 0, stopDrum = (): void => {};
        const sayMine = (line: string): void => { mySeq++; myLine = line; myText.text = wrap(line, 34); talkMe = TALK_S; drawBoxes(); };
        const sayRival = (line: string): void => { rivalSeq++; rivalLine = line; rivalText.text = wrap(line, 34); talkRival = TALK_S; drawBoxes(); };
        // With Gemini on, the bubble shows "…" until its line arrives; only if Gemini fails does the scripted line appear.
        const speak = (mine: boolean, scripted: string, what: string): void => {
            if (!geminiOn()) { if (mine) sayMine(scripted); else sayRival(scripted); return; }
            const seq = mine ? ++mySeq : ++rivalSeq;
            (mine ? myText : rivalText).text = '…';
            drawBoxes();
            const other = mine ? rivalLine : myLine;
            const who = mine ? `${run.candidate.name} (${run.candidate.archetype}: ${run.candidate.blurb})` : `${run.rival.name} (${run.rival.archetype})`;
            const prompt = `Personaje: ${who}. Pregunta del moderador: "${question().text}". ` +
                (other ? `El oponente acaba de decir: "${other}". ` : '') +
                `Su asesor le susurró: ${what}. Frase del guion de referencia: "${scripted}". Escribe una frase nueva y distinta con esa misma intención.`;
            void geminiLine(prompt).then(line => {
                if (leaving || seq !== (mine ? mySeq : rivalSeq)) return;
                if (mine) sayMine(line ?? scripted); else sayRival(line ?? scripted);
            });
        };

        // ---- The whisper panel, centre stage: the orders, the timer, the voice meter and what it heard.
        const whisper = game.text('SUSÚRRALE AL OÍDO', W / 2, 296, { size: 22, font: 'sans-bold', color: '#ffffff', stroke: { color: '#000000', width: 4 } });
        const buttons = COMMANDS.map((cmd, i) => game.ui.button({ anchor: 'center', x: (i % 2 ? 100 : -100), y: 345 + Math.floor(i / 2) * 58 - H / 2, h: 50,
            text: `${i + 1} ${COMMAND_NAMES[cmd]}`, style: 'blue', onClick: () => order(cmd) }));
        const timer = game.bars.create({ shape: 'ring', style: 'neon', x: W / 2 + 165, y: 296, width: 46, max: 1, value: 0, label: '', zones: [{ below: 0.3, fill: '#e74c3c', pulse: 2 }] });
        timer.visible = false;
        const voiceBar = game.bars.create({ anchor: 'top', y: 580, width: 300, height: 16, max: 1, value: 0, style: 'flat',
            fill: { colors: ['#2ecc71', '#f1c40f', '#e74c3c'], along: 'track' }, label: { text: 'Energía de tu voz', position: 'below' } });
        const heardText = game.text('', W / 2, 636, { size: 16, color: '#bdf5ff', stroke: { color: '#000000', width: 3 } });
        // Skipped the mic test? It can still be switched on here.
        const micButton = game.ui.button({ anchor: 'bottom', y: -12, h: 44, text: 'Activar micrófono', icon: 'microphone', style: 'orange', hidden: micReady(),
            onClick: () => { void startMic().then(ok => { if (ok) { startVoice(); micButton.ui.hidden = true; } else heardText.text = micProblem(); }); } });
        // The banner sits on a dark band so it never reads on top of the panel beneath.
        const bannerBack = game.spawn({ id: 'banner-back', texture: 'banner-back', x: W / 2, y: H / 2 - 40, layer: 'front', z: 20, alpha: 0 });
        const banner = game.text('', W / 2, H / 2 - 40, { size: 52, font: 'sans-bold', color: '#f1c40f', stroke: { color: '#000000', width: 6 } });

        let noteRow = 0;
        const note = (n: Note, x: number): void => {
            const row = noteRow++ % NOTE_ROWS;
            const t = game.text(n.text, x, PERSON_Y - 80 + row * NOTE_GAP, { size: 24, font: 'sans-bold', color: n.good ? '#7dff9a' : '#ff6b6b', stroke: { color: '#000000', width: 4 } });
            game.tween.to(t, { y: t.y - 24, alpha: 0 }, { duration: 1.8, ease: 'easeOutQuad', onComplete: () => t.destroy() });
        };
        const notes = (list: Note[], x: number): void => list.forEach((n, i) => game.after(i * 0.35, () => note(n, x)));

        let phase: Phase = 'intro', t = 0, given = 0, talkMe = 0, talkRival = 0, recent = 0, highPitch = 0, nervousShown = false;
        let bannerFor = 0, roundStart = 0, fullQuestion = '', flashIn = 0, leaving = false, silenced = false, said = '', saidFor = 0;
        const tell = (text: string): void => { said = text; saidFor = 2; };
        const setPhase = (p: Phase): void => { phase = p; t = 0; };
        const showHeader = (): void => { header.text = `DEBATE ${run.debate + 1}/${DEBATES} · RONDA ${run.round + 1}/${ROUNDS} · ${topicName()}`; };

        const order = (cmd: Command): void => {
            const open = phase === 'player' || (phase === 'linger' && t < VOICE_GRACE_S && given === 0);
            if (!open) { tell(`«${COMMAND_NAMES[cmd]}»: espera tu turno`); return; }
            if (given >= maxCommands()) { tell(`Ya diste ${maxCommands()} órdenes este turno`); return; }
            tell(`¡Entendido: ${COMMAND_NAMES[cmd]}!`);
            game.sound.play('order');
            const result = playerCommand(cmd, recent, given === 0);
            given++;
            speak(true, result.line, COMMAND_NAMES[result.cmd]);
            notes(result.notes, PLAYER_X);
            if (result.cmd === 'ataca') { game.sound.play('hit'); game.feel.shake(5, 0.25); hurt(rival); }
            if (result.grade === 'ideal') {
                game.sound.play('ding'); game.feel.zoomPunch(0.06, 0.3);
                game.particles.effect('starBurst', { x: PLAYER_X, y: PERSON_Y - 60, layer: 'front', scale: 0.8 });
            }
            if (result.grade === 'bad') { game.sound.play('gasp'); game.feel.shake(6, 0.3); }
            if (given >= maxCommands()) setPhase('linger');
        };

        const showBanner = (text: string, color = '#f1c40f'): void => {
            bannerFor = BANNER_S;
            banner.text = text; banner.color = color; banner.alpha = 1; banner.scale = 1; bannerBack.alpha = 1;
            game.tween.from(banner, { scale: 0.2, alpha: 0 }, { duration: 0.35, ease: 'easeOutBack' });
            game.tween.from(bannerBack, { alpha: 0 }, { duration: 0.2 });
            game.tween.to(banner, { alpha: 0 }, { duration: 0.3, delay: BANNER_S - 0.3 });
            game.tween.to(bannerBack, { alpha: 0 }, { duration: 0.3, delay: BANNER_S - 0.3 });
            game.sound.play('whoosh');
        };
        // A short red flash on whoever took the hit.
        const hurt = (who: typeof me): void => { who.tint = '#ff7070'; game.after(0.25, () => { who.tint = '#ffffff'; }); };

        const startRound = (): void => {
            showHeader();
            roundStart = run.approval - run.rivalApproval;
            fullQuestion = wrap(question().text, 34);
            qText.text = '';
            showBanner(`RONDA ${run.round + 1} · ${topicName()}`);
            clearCommands();   // from here on, what you say is saved for your turn
            myText.text = ''; rivalText.text = ''; mySeq++; rivalSeq++;   // last round's late answers stay unsaid
            drawBoxes();
            game.sound.play('sting');
            setPhase('question');
        };

        showBanner(`DEBATE ${run.debate + 1}: vs ${run.rival.name}`);
        qText.text = wrap('Buenas noches. Comienza el debate.', 34);
        drawBoxes();
        game.sound.play('sting');

        game.step('debate', dt => {
            if (game.input.keyPressed('Escape') || game.input.keyPressed('KeyP')) { game.scenes.push('pause'); return; }
            t += dt;

            // The voice, every step: its energy (remembered a little, since speech lands after it was loud), its pitch.
            keepVoice();
            const s = sample();
            const shout = game.input.keyDown('ShiftLeft') || game.input.keyDown('ShiftRight');
            const now = shout ? 1 : micReady() ? energy(s.level) : KEY_ENERGY;
            recent = Math.max(now, recent - ENERGY_MEMORY * dt);
            voiceBar.value = micReady() || shout ? now : 0;
            // What the voice heard, what is saved for the turn, or what just happened to an order.
            saidFor -= dt;
            const waiting = queuedCommands();
            heardText.color = saidFor > 0 ? '#7dff9a' : '#bdf5ff';
            if (saidFor > 0) heardText.text = said;
            else if (waiting.length && phase !== 'player') heardText.text = `Guardado para tu turno: ${waiting.map(c => COMMAND_NAMES[c]).join(', ')}`;
            else if (micReady() || !micProblem()) heardText.text = voiceProblem() || (voiceStatus() === 'listening' ? `Oído: «${lastHeard().slice(-40)}»` : 'Teclado: 1-8 órdenes · Shift = gritar');
            else heardText.text = micProblem();
            micButton.ui.hidden = micReady();   // the mic lost mid-debate: offer it again

            // Orders: from the voice (saved from the question on, run when your turn opens), the keys, or the buttons.
            const voiceOpen = phase === 'player' || (phase === 'linger' && t < VOICE_GRACE_S && given === 0);
            if (voiceOpen) for (const c of takeCommands()) order(c);
            else if (phase !== 'question' && phase !== 'rival') for (const c of takeCommands()) order(c);   // says why it can't
            if (phase === 'player') {
                COMMANDS.forEach((c, i) => { if (game.input.keyPressed(`Digit${i + 1}`) || game.input.keyPressed(`Numpad${i + 1}`)) order(c); });
                const absurd = voicePressure(now, dt);
                if (absurd) { sayMine(absurd); game.sound.play('absurd'); game.feel.shake(10, 0.5); game.feel.flash('#ffffff', 0.15); game.tween.to(me, { rot: 0.12 }, { duration: 0.08, yoyo: true, loop: 5 }); note({ text: '¡Perdió el control!', good: false }, PLAYER_X); }
                if (micReady() && s.pitch > calib.pitch * NERVOUS_PITCH && now > 0.15) highPitch += dt;
                if (highPitch > NERVOUS_S && !nervousShown) { nervousShown = true; note(nerves(), PLAYER_X); }
            }
            // The whisper panel steps aside while a banner is up, so the two never overlap.
            bannerFor -= dt;
            buttons.forEach(b => { b.ui.disabled = phase !== 'player'; b.ui.hidden = bannerFor > 0; });
            whisper.visible = bannerFor <= 0;

            // The faces talk while they speak, and sweat when the meter runs hot.
            talkMe -= dt; talkRival -= dt; clock += dt;
            pose(me, talkMe > 0 ? 1 : run.chaos > 70 ? 2 : 0, clock);
            pose(rival, talkRival > 0 ? 1 : run.rivalApproval < run.approval - 10 ? 2 : 0, clock);
            fans.forEach((f, i) => f.setFrame(FAN_IDLE[(Math.floor(clock * FAN_FPS) + i) % FAN_IDLE.length]!));

            bApproval.value = run.approval; bCoherence.value = run.coherence; bCred.value = run.cred; bChaos.value = run.chaos; bRival.value = run.rivalApproval;

            // Camera flashes from the audience, now and then.
            flashIn -= dt;
            if (flashIn <= 0) {
                flashIn = game.rng.between(0.4, 1.4);
                const f = game.rng.pick(fans);
                game.particles.burst({ x: f.x, y: f.y - 30, count: 6, layer: 'front', frame: 'particle:flare', blend: 'add', speed: [10, 40], lifespan: [0.15, 0.3], color: ['#ffffff', '#fff3b0'] });
            }
            if (phase === 'question') qText.text = fullQuestion.slice(0, Math.floor(t * 45));

            if (run.scandal && phase !== 'done') { finishDebate(); setPhase('done'); showBanner('¡ESCÁNDALO TOTAL!', '#ff4d4d'); game.sound.play('buzzer'); game.feel.shake(12, 0.6); return; }

            if (phase === 'intro' && t >= INTRO_S) startRound();
            else if (phase === 'question' && t >= QUESTION_S) {
                qText.text = fullQuestion;
                const r = rivalTurn();
                if (r.move === 'expone') sayRival(r.line);   // an exposure quotes the real contradiction: keep it
                else speak(false, r.line, COMMAND_NAMES[r.move]);
                if (r.move === 'ataca') { game.sound.play('hit'); game.feel.shake(6, 0.3); hurt(me); }
                notes(r.notes, r.move === 'ataca' || r.move === 'expone' ? PLAYER_X : RIVAL_X);
                if (r.move === 'expone') { game.sound.play('expose'); game.feel.flash('#ff0000', 0.2); game.feel.shake(10, 0.4); showBanner('¡EXPUESTO!', '#ff4d4d'); hurt(me); }
                setPhase('rival');
            } else if (phase === 'rival' && t >= RIVAL_S) {
                given = 0; highPitch = 0; nervousShown = false; silenced = false;
                timer.visible = true;
                setPhase('player');
            } else if (phase === 'player') {
                const left = turnTime() - t;
                timer.value = Math.max(0, left / turnTime());
                if (Math.ceil(left) !== Math.ceil(left + dt) && left < 3 && left > 0) game.after(TICK_S, game.sound.play('tick'));   // the file rings longer than a second: cut it
                if (left <= 0) setPhase('linger');
            } else if (phase === 'linger' && t >= VOICE_GRACE_S && given === 0 && !silenced) {
                silenced = true;
                const r = silence(); sayMine(r.line); notes(r.notes, PLAYER_X); game.sound.play('buzzer');
            } else if (phase === 'linger' && t >= LINGER_S + (given === 0 ? VOICE_GRACE_S : 0)) {
                timer.visible = false;
                const swing = run.approval - run.rivalApproval - roundStart;
                const frame = swing > 2 ? 1 : swing < -2 ? 2 : 0;
                if (frame !== 0) react(frame === 1);
                fans.forEach((f, i) => { if (frame === 1) game.tween.to(f, { y: f.y - 14 }, { duration: 0.15, yoyo: true, loop: 3, delay: (i % 5) * 0.05 }); });
                if (frame === 1) { game.sound.play('applause'); game.particles.effect('confetti', { x: PLAYER_X + 120, y: 520, layer: 'front', scale: 0.8 }); }
                else if (frame === 2) { game.sound.play('boo'); fans.forEach((f, i) => game.tween.to(f, { x: f.x + 4 }, { duration: 0.06, yoyo: true, loop: 6, delay: (i % 3) * 0.03 })); }
                setPhase('react');
            } else if (phase === 'react' && t >= REACT_S) {
                if (endRound()) { setPhase('done'); showBanner('FIN DEL DEBATE'); stopDrum = game.sound.play('drumroll'); } else startRound();
            } else if (phase === 'done' && t >= 2 && !leaving) {
                leaving = true;
                stopDrum();   // the roll ends as the result comes in
                void game.transition.go('result', { kind: 'fade', color: '#000000' });
            }
        });
    },
};

