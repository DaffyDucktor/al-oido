import { game } from '../engine.js';
import { calib, energy, micProblem, micReady, sample, startMic } from '../voice/AudioAnalyzer.js';
import { COMMAND_NAMES, COMMANDS, lastHeard, startVoice, takeCommands, voiceProblem, voiceStatus } from '../voice/VoiceInput.js';

/**
 * The microphone test, after the design: a moment of quiet (the room's noise), a spoken phrase (the normal level
 * and pitch), one shout (the top of the range), then a live test where each of the 8 orders lights up when it is
 * understood. With the mic already on it opens straight on the test. "Usar teclado" skips it all: keys 1-8 give the
 * orders and Shift held is shouting. Esc goes back to the cover.
 */
const QUIET_S = 1.5, SPEAK_S = 3.5, SHOUT_S = 3;
const LIT_S = 2;                       // how long a heard order stays lit

type Phase = 'ask' | 'waiting' | 'quiet' | 'speak' | 'shout' | 'test';

export const Calibration = {
    name: 'calibration',
    enter(): void {
        const W = game.screen.width, H = game.screen.height;
        game.background.picture('studio', 'cover');
        game.ui.label({ anchor: 'top', y: 20, w: 760, h: 90, text: 'Prueba de micrófono', style: 'heading' });
        const say = game.text('Probemos tu micrófono.', W / 2, 160, { size: 30, font: 'sans-bold', color: '#ffffff', stroke: { color: '#000000', width: 4 } });
        const info = game.text('', W / 2, 205, { size: 20, color: '#ffb36b', stroke: { color: '#000000', width: 3 } });
        const meter = game.bars.create({ style: 'neon', anchor: 'top', y: 240, width: 560, height: 26, max: 1, value: 0,
            fill: { colors: ['#2ecc71', '#f1c40f', '#e74c3c'], along: 'track' }, label: { text: 'Volumen', position: 'before' } });
        const heardText = game.text('', W / 2, 305, { size: 22, color: '#bdf5ff', stroke: { color: '#000000', width: 3 } });

        // The eight orders, lit when heard (or clicked, to see how one lights).
        const lit = new Map<string, number>();
        const chips = COMMANDS.map((cmd, i) => game.ui.button({ anchor: 'center', x: (i % 4 - 1.5) * 250, y: 380 + Math.floor(i / 4) * 64 - H / 2, h: 50,
            text: COMMAND_NAMES[cmd], style: 'flat', onClick: () => lit.set(cmd, LIT_S) }));
        chips.forEach(c => { c.ui.hidden = true; });

        let phase: Phase = micReady() ? 'test' : 'ask', t = 0, peak = 0, sum = 0, n = 0;
        const pitches: number[] = [];
        const calibrate = (): void => {
            if (phase === 'waiting' || phase === 'quiet' || phase === 'speak' || phase === 'shout') return;
            phase = 'waiting';
            info.text = '';
            say.text = 'Esperando permiso del micrófono…';
            void startMic().then(ok => {
                if (!ok) { phase = 'ask'; say.text = 'No se pudo abrir el micrófono.'; info.text = micProblem(); return; }
                startVoice();
                chips.forEach(c => { c.ui.hidden = true; });
                phase = 'quiet'; t = 0; sum = 0; n = 0;
            });
        };
        const mic = game.ui.button({ anchor: 'center', x: -230, y: 270, h: 76, text: 'Activar micrófono', style: 'orange', icon: 'microphone', onClick: calibrate });
        const go = game.ui.button({ anchor: 'center', x: 230, y: 270, h: 76, text: 'Usar teclado', style: 'good', icon: 'play', onClick: () => game.scenes.go('debate') });
        const toTest = (): void => {
            phase = 'test';
            say.text = 'Di una orden: «ataca», «sonríe», «cita datos»…';
            chips.forEach(c => { c.ui.hidden = false; });
            mic.ui.text = 'Calibrar de nuevo'; mic.ui.icon = 'restart';
            go.ui.text = 'Comenzar debate';
        };
        if (phase === 'test') toTest();

        game.step('calibration', dt => {
            if (game.input.keyPressed('Escape')) { game.scenes.go('title'); return; }
            const s = sample();
            meter.value = micReady() ? energy(s.level) : 0;
            for (const c of takeCommands()) { lit.set(c, LIT_S); game.sound.play('order'); }
            COMMANDS.forEach((cmd, i) => {
                const left = (lit.get(cmd) ?? 0) - dt;
                lit.set(cmd, left);
                chips[i]!.ui.style = left > 0 ? 'good' : 'flat';
            });
            if (phase === 'test') {
                const problem = voiceProblem() || micProblem();
                info.text = problem || (voiceStatus() === 'unsupported' ? 'Aquí no se reconocen órdenes de voz. Usa las teclas 1-8.' : '');
                heardText.text = lastHeard() ? `Oído: «${lastHeard().slice(-50)}»` : '';
                if (game.input.keyPressed('Enter')) game.scenes.go('debate');
                return;
            }
            if (phase === 'ask' || phase === 'waiting') return;
            t += dt;
            if (phase === 'quiet') {
                say.text = 'Silencio un momento…';
                sum += s.level; n++;
                if (t >= QUIET_S) { calib.floor = (sum / Math.max(1, n)) * 1.2 + 0.002; phase = 'speak'; t = 0; sum = 0; n = 0; }
            } else if (phase === 'speak') {
                say.text = 'Di con voz normal: «Buenas noches a todos»';
                if (s.level > calib.floor * 2) { sum += s.level; n++; }
                if (s.pitch > 0) pitches.push(s.pitch);
                if (t >= SPEAK_S) {
                    calib.voice = n ? sum / n : calib.floor * 4;
                    pitches.sort((a, b) => a - b);
                    if (pitches.length) calib.pitch = pitches[Math.floor(pitches.length / 2)]!;
                    phase = 'shout'; t = 0; peak = 0;
                }
            } else if (phase === 'shout') {
                say.text = '¡Ahora grita una vez: «¡ATACA!»!';
                peak = Math.max(peak, s.level);
                if (t >= SHOUT_S) {
                    calib.shout = Math.max(peak * 0.8, calib.voice * 1.8, calib.floor * 4);
                    calib.done = true;
                    toTest();
                }
            }
        });
    },
};
