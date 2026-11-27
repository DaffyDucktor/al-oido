import { game } from './engine.js';
import data from './data/candidates.json';

/**
 * Every picture the game paints, by name: the cover, the studio, the podium, every candidate (three frames: still,
 * talking, stressed), the moderator and the audience (three frames: neutral, cheering, booing). main.ts calls this once.
 * The candidates are caricatures: each is told apart by a trait (a hat, glasses, a bald head, long hair, a chain).
 */
export const PERSON_W = 180, PERSON_H = 230;
export const FAN_W = 52, FAN_H = 60;
const FAN_SKINS = ['#ffdbac', '#e0ac69', '#c68642', '#8d5524'];
const FAN_SHIRTS = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#ecf0f1'];
const RED = '#c0392b', GOLD = '#f1c40f', NAVY = '#1f4e8c';

type Look = { hair: string; glasses: boolean; hat: boolean; long: boolean; chain: boolean };
type Colors = { suit: string; skin: string; hair: string };

function person(name: string, c: Colors, look: Look): void {
    game.paint(name, PERSON_W, PERSON_H, (ctx, frame) => {
        const cx = PERSON_W / 2;
        // Long hair falls behind the shoulders, so it goes first.
        if (look.long) { ctx.fillStyle = c.hair; ctx.beginPath(); ctx.roundRect(cx - 66, 40, 132, 130, 30); ctx.fill(); }
        // Suit, shirt and tie (a blouse collar for long hair).
        ctx.fillStyle = c.suit;
        ctx.beginPath(); ctx.moveTo(20, PERSON_H); ctx.lineTo(38, 158); ctx.lineTo(cx, 150); ctx.lineTo(PERSON_W - 38, 158); ctx.lineTo(PERSON_W - 20, PERSON_H); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(cx - 18, 152); ctx.lineTo(cx, 196); ctx.lineTo(cx + 18, 152); ctx.closePath(); ctx.fill();
        if (!look.long) {
            ctx.fillStyle = RED;
            ctx.beginPath(); ctx.moveTo(cx - 6, 156); ctx.lineTo(cx + 6, 156); ctx.lineTo(cx + 9, 196); ctx.lineTo(cx, 206); ctx.lineTo(cx - 9, 196); ctx.closePath(); ctx.fill();
        }
        if (look.chain) {
            ctx.strokeStyle = '#f1c40f'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(cx, 150, 34, 0.25, Math.PI - 0.25); ctx.stroke();
            ctx.fillStyle = '#f1c40f'; ctx.beginPath(); ctx.arc(cx, 186, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#8a6d00'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', cx, 187);
        }
        // A campaign pin on the lapel.
        ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(cx - 46, 176, 6, 0, Math.PI * 2); ctx.fill();
        // Neck, ears and the big caricature head.
        ctx.fillStyle = c.skin;
        ctx.fillRect(cx - 16, 130, 32, 26);
        ctx.beginPath(); ctx.ellipse(cx, 84, 60, 68, 0, 0, Math.PI * 2); ctx.fill();
        if (!look.long) { ctx.beginPath(); ctx.ellipse(cx - 60, 90, 10, 16, 0, 0, Math.PI * 2); ctx.ellipse(cx + 60, 90, 10, 16, 0, 0, Math.PI * 2); ctx.fill(); }
        // Hair.
        ctx.fillStyle = c.hair;
        ctx.beginPath();
        if (look.hair === 'bald') { ctx.ellipse(cx - 54, 70, 12, 24, 0.2, 0, Math.PI * 2); ctx.ellipse(cx + 54, 70, 12, 24, -0.2, 0, Math.PI * 2); }
        else if (look.hair === 'neat') { ctx.ellipse(cx, 40, 62, 32, 0, Math.PI, 0); ctx.rect(cx - 62, 38, 12, 34); ctx.rect(cx + 50, 38, 12, 34); }
        else if (look.hair === 'swoop') { ctx.ellipse(cx, 36, 62, 30, 0, Math.PI, 0); ctx.ellipse(cx + 26, 30, 42, 18, -0.3, 0, Math.PI * 2); }
        else if (look.hair === 'side') { ctx.ellipse(cx, 38, 62, 30, 0, Math.PI, 0); ctx.ellipse(cx - 40, 40, 26, 14, 0.4, 0, Math.PI * 2); }
        else if (look.hair === 'long') { ctx.ellipse(cx, 40, 66, 38, 0, Math.PI, 0); ctx.moveTo(cx - 10, 10); ctx.quadraticCurveTo(cx - 50, 30, cx - 60, 70); ctx.lineTo(cx - 64, 40); }
        ctx.fill();
        if (look.long) { ctx.fillStyle = '#f1c40f'; ctx.beginPath(); ctx.arc(cx - 58, 112, 5, 0, Math.PI * 2); ctx.arc(cx + 58, 112, 5, 0, Math.PI * 2); ctx.fill(); }
        // The wide-brimmed hat of the north.
        if (look.hat) {
            ctx.fillStyle = '#f8f4e3'; ctx.strokeStyle = '#b8ad8a'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(cx, 34, 92, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cx - 46, 34); ctx.quadraticCurveTo(cx - 50, -14, cx, -12); ctx.quadraticCurveTo(cx + 50, -14, cx + 46, 34); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#1b1b1b'; ctx.fillRect(cx - 47, 18, 94, 10);
        }
        // Eyes and brows: stressed brows tilt in.
        const tilt = frame === 2 ? 6 : 0;
        for (const side of [-1, 1]) {
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(cx + side * 22, 80, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(cx + side * 22 + side * 2, 82, 5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = look.hair === 'bald' || look.hat ? '#1b1b1b' : c.hair; ctx.lineWidth = 5; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(cx + side * 10, 62 + tilt); ctx.lineTo(cx + side * 34, 60 - tilt); ctx.stroke();
        }
        if (look.glasses) {
            ctx.strokeStyle = '#222222'; ctx.lineWidth = 3;
            ctx.strokeRect(cx - 38, 70, 32, 22); ctx.strokeRect(cx + 6, 70, 32, 22);
            ctx.beginPath(); ctx.moveTo(cx - 6, 80); ctx.lineTo(cx + 6, 80); ctx.stroke();
        }
        // Nose and mouth (lipstick with long hair).
        ctx.fillStyle = '#00000022'; ctx.beginPath(); ctx.ellipse(cx, 100, 10, 14, 0, 0, Math.PI * 2); ctx.fill();
        const lips = look.long ? '#c0392b' : '#5a1a1a';
        ctx.fillStyle = lips; ctx.strokeStyle = lips; ctx.lineWidth = 4;
        if (frame === 1) { ctx.beginPath(); ctx.ellipse(cx, 124, 18, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 12, 113, 24, 5); }
        else if (frame === 2) { ctx.beginPath(); ctx.arc(cx, 134, 14, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(cx, 114, 18, 0.2, Math.PI - 0.2); ctx.stroke(); }
        if (frame === 2) { // sweat
            ctx.fillStyle = '#7fd4ff';
            for (const [x, y] of [[cx + 52, 52], [cx - 50, 60]] as const) { ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.quadraticCurveTo(x + 7, y + 4, x, y + 6); ctx.quadraticCurveTo(x - 7, y + 4, x, y - 10); ctx.fill(); }
        }
    }, { frames: 3 });
}

export function paintArt(): void {
    data.players.forEach(p => person(`cand-${p.id}`, p, p.look));
    data.rivals.forEach(r => person(`rival-${r.id}`, r, r.look));
    person('moderator', { suit: '#2c3e50', skin: '#e8b98a', hair: '#555555' }, { hair: 'neat', glasses: true, hat: false, long: false, chain: false });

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

    // The audience: four faces, each neutral, cheering and booing.
    FAN_SKINS.forEach((skin, i) => game.paint(`fan${i}`, FAN_W, FAN_H, (ctx, frame) => {
        const cx = FAN_W / 2;
        ctx.fillStyle = FAN_SHIRTS[i % FAN_SHIRTS.length]!; ctx.beginPath(); ctx.ellipse(cx, FAN_H, 24, 16, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(cx, 26, 20, 0, Math.PI * 2); ctx.fill();
        if (frame === 1) { ctx.beginPath(); ctx.arc(4, 22, 7, 0, Math.PI * 2); ctx.arc(FAN_W - 4, 22, 7, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#1b1b1b';
        ctx.beginPath(); ctx.arc(cx - 7, 22, 3, 0, Math.PI * 2); ctx.arc(cx + 7, 22, 3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 2.5; ctx.beginPath();
        if (frame === 1) ctx.arc(cx, 30, 8, 0.1, Math.PI - 0.1);
        else if (frame === 2) { ctx.arc(cx, 40, 8, Math.PI * 1.15, Math.PI * 1.85); ctx.moveTo(cx - 12, 13); ctx.lineTo(cx - 3, 17); ctx.moveTo(cx + 12, 13); ctx.lineTo(cx + 3, 17); }
        else { ctx.moveTo(cx - 6, 34); ctx.lineTo(cx + 6, 34); }
        ctx.stroke();
    }, { frames: 3 }));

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

export const FAN_KINDS = FAN_SKINS.length;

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
