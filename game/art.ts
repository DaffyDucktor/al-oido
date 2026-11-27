import { game } from './engine.js';

/**
 * Every picture the game paints, by name: the cover, the studio, the podium, the banner, the logo. The people are
 * image files in game/sprites (listed under "assets" in manifest.json), loaded by loadSprites() before the game starts:
 * a portrait per candidate and the moderator, and the audience as pixel-art sheets (16 px art, enlarged 3x on disk so
 * it stays crisp) with two emotes. A portrait has one picture, so talking and stress are shown by pose().
 */
export const PORTRAIT_H = 270;          // every candidate portrait is drawn this tall, whatever size its file is
export const FAN_W = 48, FAN_H = 48;    // one audience frame (16 px art at 3x)
export const FAN_KINDS = 15;            // NPC_1 … NPC_15
export const FAN_IDLE = [8, 9, 10, 11]; // row 1 of each sheet (row 0 is its title): facing us, standing
const TALK_BOB = 0.035, TALK_HZ = 7, STRESS_WOBBLE = 0.03, STRESS_HZ = 9;
const GOLD = '#f1c40f', NAVY = '#1f4e8c';

const PORTRAITS: Record<string, string> = {
    'cand-exagerado': 'sprites/cand-exagerado.png',
    'rival-populista': 'sprites/rival-populista.jpg',
    'rival-agresivo': 'sprites/rival-agresivo.webp',
    'rival-tecnocrata': 'sprites/rival-tecnocrata.png',
    moderator: 'sprites/moderator.png',
};

/** Loads every person's picture; main.ts awaits it before the game starts. */
export function loadSprites(): ReturnType<typeof game.assets.load> {
    return game.assets.load([
        ...Object.entries(PORTRAITS).map(([key, url]) => ({ kind: 'image' as const, key, url })),
        ...Array.from({ length: FAN_KINDS }, (_, i) => ({ kind: 'image' as const, key: `fan${i}`, url: `sprites/npc/NPC_${i + 1}.png`, w: FAN_W, h: FAN_H, cols: 8, rows: 13 })),
        { kind: 'image' as const, key: 'emote-happy', url: 'sprites/npc/happy.png', w: FAN_W, h: FAN_H, cols: 4 },
        { kind: 'image' as const, key: 'emote-angry', url: 'sprites/npc/angry.png', w: FAN_W, h: FAN_H, cols: 4 },
    ]);
}

type Posable = { sx: number; sy: number; rot: number };
/** A portrait's pose: 0 still, 1 talking (a bob), 2 stressed (a nervous wobble). `t` is the scene's clock. */
export function pose(who: Posable, state: number, t: number): void {
    who.sy = 1 + (state === 1 ? TALK_BOB * Math.abs(Math.sin(t * TALK_HZ)) : 0);
    who.sx = 1;
    if (state === 2) who.rot = STRESS_WOBBLE * Math.sin(t * STRESS_HZ);
    else if (state === 0) who.rot = 0;   // talking leaves rot alone, so the "lost control" shake tween still plays
}
export function paintArt(): void {

    game.paint('podium', 220, 130, ctx => {
        const g = ctx.createLinearGradient(0, 0, 0, 130);
        g.addColorStop(0, '#f4f6f7'); g.addColorStop(1, '#aab7b8');
        ctx.fillStyle = '#1c2833'; ctx.fillRect(0, 0, 220, 14);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(10, 14); ctx.lineTo(210, 14); ctx.lineTo(196, 130); ctx.lineTo(24, 130); ctx.closePath(); ctx.fill();
        ctx.fillStyle = NAVY; ctx.fillRect(30, 40, 160, 44);
        ctx.fillStyle = GOLD; star(ctx, 110, 108, 13);
        ctx.fillStyle = '#555555'; ctx.fillRect(100, -40, 6, 54); ctx.beginPath(); ctx.arc(103, -42, 9, 0, Math.PI * 2); ctx.fill();
    });

    game.paint('studio', 1280, 720, ctx => studio(ctx, false));
    game.paint('cover', 1280, 720, ctx => studio(ctx, true));

    game.paint('banner-back', 1000, 100, ctx => {
        ctx.fillStyle = '#000000c0'; ctx.beginPath(); ctx.roundRect(0, 0, 1000, 100, 20); ctx.fill();
    });

    game.paint('live', 110, 34, ctx => {
        ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.roundRect(0, 0, 110, 34, 8); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(18, 17, 6, 0, Math.PI * 2); ctx.fill();
        ctx.font = 'bold 18px sans-serif'; ctx.textBaseline = 'middle'; ctx.fillText('EN VIVO', 30, 18);
    });

    // A big ear with sound waves: the cover's emblem.
    game.paint('ear', 200, 220, ctx => {
        ctx.fillStyle = '#f1c27d'; ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(60, 200); ctx.bezierCurveTo(20, 150, 10, 30, 90, 20); ctx.bezierCurveTo(160, 10, 175, 90, 140, 120); ctx.bezierCurveTo(115, 140, 110, 160, 100, 190); ctx.quadraticCurveTo(85, 215, 60, 200); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(70, 150); ctx.bezierCurveTo(50, 110, 60, 60, 95, 55); ctx.bezierCurveTo(130, 50, 135, 95, 110, 105); ctx.stroke();
    });
    game.paint('wave', 60, 120, ctx => {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-30, 60, 70, -0.7, 0.7); ctx.stroke();
    });
}

/** The TV studio; the cover adds the flag's sunburst rays and the big screen. */
function studio(ctx: CanvasRenderingContext2D, cover: boolean): void {
    const sky = ctx.createLinearGradient(0, 0, 0, 720);
    sky.addColorStop(0, cover ? '#06103a' : '#0a1440'); sky.addColorStop(0.6, cover ? '#1d3a8a' : '#1d2f7a'); sky.addColorStop(1, '#0a0f2a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
    if (cover) {
        // Sunburst rays from behind the logo, red and white.
        ctx.save(); ctx.translate(640, 250);
        for (let i = 0; i < 24; i++) {
            ctx.fillStyle = i % 2 ? '#ffffff12' : '#f1c40f22';
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 1100, (i * Math.PI) / 12, ((i + 1) * Math.PI) / 12); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const x of [250, 640, 1030]) {
        const cone = ctx.createLinearGradient(0, 0, 0, 620);
        cone.addColorStop(0, '#ffffff30'); cone.addColorStop(1, '#ffffff00');
        ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(x - 30, 0); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 170, 620); ctx.lineTo(x - 170, 620); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    if (!cover) { ctx.fillStyle = '#ffffff10'; for (let i = 0; i < 12; i++) ctx.fillRect(i * 110 + 20, 240, 50, 330); }
    const floor = ctx.createLinearGradient(0, 570, 0, 720);
    floor.addColorStop(0, '#2b1d4a'); floor.addColorStop(1, '#0d0820');
    ctx.fillStyle = floor; ctx.fillRect(0, 570, 1280, 150);
    ctx.fillStyle = GOLD; ctx.fillRect(0, 566, 1280, 5);
    if (cover) {
        // Bunting along the top .
        for (let i = 0; i < 32; i++) {
            ctx.fillStyle = i % 2 ? GOLD : NAVY;
            ctx.beginPath(); ctx.moveTo(i * 40, 0); ctx.lineTo(i * 40 + 40, 0); ctx.lineTo(i * 40 + 20, 34); ctx.closePath(); ctx.fill();
        }
    }
}


/** The game's sounds, all synthesised. */
export function defineSounds(): void {
    game.sound.defineAll({
        sting: { notes: 'G4 C5 E5 G5:2 E5 G5:3', step: 0.09, type: 'square', volume: 0.35 },
        applause: { type: 'noise', noise: 'pink', duration: 1.4, filter: { type: 'bandpass', freq: 2500, q: 0.6 }, volume: 0.45 },
        boo: { type: 'sawtooth', freq: 140, freqEnd: 90, duration: 0.9, volume: 0.3 },
        gasp: { type: 'noise', noise: 'white', duration: 0.5, filter: { type: 'bandpass', freq: 900, freqEnd: 1800, q: 2 }, volume: 0.35 },
        tick: { type: 'square', freq: 1200, duration: 0.03, volume: 0.15 },
        buzzer: { type: 'sawtooth', freq: 220, freqEnd: 110, duration: 0.4, volume: 0.35 },
        order: { notes: [660, 990], duration: 0.12, type: 'triangle', volume: 0.3 },
        ding: { notes: [1320, 1760, 2640], duration: 0.35, type: 'sine', volume: 0.35 },
        hit: { type: 'noise', duration: 0.25, filter: { type: 'lowpass', freq: 1400, freqEnd: 200 }, volume: 0.5 },
        whoosh: { type: 'noise', noise: 'pink', duration: 0.35, filter: { type: 'bandpass', freq: 400, freqEnd: 3000, q: 1 }, volume: 0.3 },
        shutter: { type: 'noise', duration: 0.05, filter: { type: 'highpass', freq: 3000 }, volume: 0.12 },
        expose: { notes: 'C5 G4 E4 C4:2', step: 0.08, type: 'square', volume: 0.35 },
        absurd: { type: 'square', freq: 300, freqEnd: 1400, duration: 0.5, volume: 0.3 },
        fanfare: { notes: 'C5 E5 G5 C6:2 G5 C6:4', step: 0.1, type: 'square', volume: 0.35 },
        drumroll: { type: 'noise', duration: 1.2, filter: { type: 'lowpass', freq: 600 }, volume: 0.3 },
        theme: [
            { type: 'square', duty: 0.25, tempo: 132, notes: 'G4 C5 E5 G5 - E5 G5 - A5 G5 E5 C5 D5 - - -', volume: 0.22 },
            { type: 'triangle', tempo: 132, notes: 'C3 - G3 - C3 - G3 - F3 - C4 - G3 - G2 -', volume: 0.3 },
        ],
    });
    // The recorded sounds (game/sfx, listed under "assets" in manifest.json) replace the synthesised ones by name;
    // fanfare and shutter have no file yet and stay synthesised. The theme is music, played by URL in Title.ts.
    game.sound.defineAll(Object.fromEntries(SFX_FILES.map(f => [f.replace(/\.\w+$/, ''), `sfx/${f}`])));
}

const SFX_FILES = ['absurd.wav', 'applause.wav', 'boo.mp3', 'buzzer.wav', 'ding.wav', 'drumroll.wav', 'expose.wav', 'gasp.mp3',
    'hit.wav', 'order.wav', 'sting.wav', 'tick.wav', 'whoosh.wav'];
export const THEME_URL = 'sfx/theme.mp3';

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
}
