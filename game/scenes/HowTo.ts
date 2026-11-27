import { game } from '../engine.js';
import { geminiKey, geminiLine, geminiProblem, setGeminiKey } from '../ai/Gemini.js';

/**
 * How to play, from the title: the goal, the turn, the eight orders, the voice, the meters; and below them the
 * optional Gemini key that makes the candidates' lines live. Volver / Esc goes back to the title.
 */
const COL_L = 70, COL_R = 680, TOP = 120;

const LEFT = [
    'OBJETIVO',
    'Eres el asesor de Tito Grandote. Gana 3 debates terminando',
    'cada uno con más Aprobación que tu rival.',
    '',
    'CADA RONDA',
    '1. El moderador pregunta.  2. El rival responde.',
    '3. TU TURNO: susúrrale hasta 2 órdenes antes del reloj.',
    '4. El público reacciona.  Si no dices nada, se queda en blanco.',
    '',
    'LAS 8 ÓRDENES (di la palabra, tecla 1-8 o botón)',
    '1 Ataca · 2 Defiende · 3 Promete · 4 Evade',
    '5 Cambia de tema · 6 Sonríe · 7 Cita datos · 8 Calma',
];
const RIGHT = [
    'TU VOZ IMPORTA',
    'Susurrar = sereno y presidencial. Gritar = más impacto,',
    'pero sube el Descontrol (Shift = gritar con teclado).',
    'Si el Descontrol llega a 100, dice un disparate.',
    '',
    'MEDIDORES',
    'Coherencia: no prometas cosas opuestas, el rival te expone.',
    'Credibilidad: las cifras pueden ser inventadas...',
    'La primera orden del turno es la que califica la pregunta.',
    '',
    'Usa Chrome o Edge y permite el micrófono.',
];

export const HowTo = {
    name: 'howto',
    enter(): void {
        const W = game.screen.width;
        game.background.picture('studio', 'cover');
        game.ui.panel({ anchor: 'center', w: W, h: game.screen.height, safeArea: false, style: { fill: '#000000c0', radius: 0, border: 0, bevel: 0, gloss: 0, shadow: 0 } });
        game.ui.label({ anchor: 'top', y: 20, w: 520, h: 80, text: 'CÓMO JUGAR', style: 'heading' });
        const body = { size: 19, color: '#ffffff', align: 'left' as const, baseline: 'top' as const, stroke: { color: '#000000', width: 3 } };
        game.text(LEFT.join('\n'), COL_L, TOP, body);
        game.text(RIGHT.join('\n'), COL_R, TOP, body);

        // ---- Gemini (optional): the player's own free key.
        game.text('DEBATES CON IA (opcional): pega tu clave gratuita de Gemini (aistudio.google.com → Get API key)', W / 2, 495, { size: 18, font: 'sans-bold', color: '#f1c40f', stroke: { color: '#000000', width: 3 } });
        const status = game.text('', W / 2, 590, { size: 17, color: '#bdf5ff', stroke: { color: '#000000', width: 3 } });
        const show = (): void => { status.text = geminiKey() ? 'IA activada: las frases se escriben en vivo.' : 'Sin clave: se usan las frases del guion.'; };
        show();
        const field = game.ui.input({ anchor: 'top', x: -150, y: 520, w: 560, h: 48, value: geminiKey(), placeholder: 'Clave de API de Gemini', password: true, maxLength: 80,
            onSubmit: (text: string) => { setGeminiKey(text); show(); } });
        const test = (): void => {
            setGeminiKey(field.ui.textValue ?? '');
            if (!geminiKey()) { show(); return; }
            status.text = 'Probando la clave…';
            void geminiLine('Personaje: un candidato experimentado. Saluda al público del debate.').then(line => { status.text = line ? `Funciona: «${line}»` : `Error: ${geminiProblem() || 'No respondió.'}`; });
        };
        game.ui.button({ anchor: 'top', x: 230, y: 520, h: 48, text: 'Probar', style: 'orange', onClick: test });
        game.ui.button({ anchor: 'top', x: 380, y: 520, h: 48, text: 'Borrar', style: 'bad', onClick: () => { setGeminiKey(''); field.ui.textValue = ''; show(); } });

        const back = (): void => { setGeminiKey(field.ui.textValue ?? geminiKey()); void game.transition.go('title', { kind: 'fade', color: '#000000' }); };
        game.ui.button({ anchor: 'bottom', y: -20, h: 70, text: 'Volver', icon: 'back', style: 'good', onClick: back });
        game.step('howto', () => { if (game.input.keyPressed('Escape') && !field.ui.focused) back(); });
    },
};
