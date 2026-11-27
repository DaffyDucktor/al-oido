import { game } from '../engine.js';
import assets from '../assets.json';
import { FAN_IDLE, FAN_KINDS, FAN_W, PORTRAIT_H, pose, THEME_URL } from '../art.js';
import { PLAYERS } from '../Candidate.js';
import { newCampaign } from '../DebateEngine.js';

/**
 * The cover: the game's name over a red-and-white studio, its ear emblem sending sound waves, two candidates arguing
 * at their podiums, an audience with camera flashes and confetti. Jugar (or Enter / Space) starts a campaign and goes to the microphone test.
 */
const NAME = 'AL OÍDO';
const FLASH_EVERY = 0.45, CONFETTI_EVERY = 4;
const FANS = 25, FAN_Y = 690, FAN_FPS = 4;

let stopMusic = (): void => {};

export const Title = {
    name: 'title',
    enter(): void {
        const W = game.screen.width;
        game.background.picture('cover', 'cover');
        game.sound.music(THEME_URL, { fadeIn: 0.5 });
        stopMusic = () => game.sound.stopMusic({ fadeOut: 0.6 });
        game.ui.muteButton();

        // The logo: the ear, its waves pulsing out, and the name dropping in.
        const ear = game.spawn({ id: 'ear', texture: 'ear', x: 300, y: 170, layer: 'front', scale: 0.7, rot: -0.15 });
        game.tween.to(ear, { rot: 0.05 }, { duration: 1.2, yoyo: true, loop: true, ease: 'easeInOutSine' });
        [0, 1, 2].forEach(i => {
            const w = game.spawn({ id: 'wave', texture: 'wave', x: 380 + i * 34, y: 160, layer: 'front', scale: 0.5 + i * 0.25, alpha: 0 });
            game.tween.to(w, { alpha: 1 }, { duration: 0.5, yoyo: true, loop: true, delay: i * 0.25 });
        });
        const logo = game.ui.label({ anchor: 'top', y: 70, w: 640, h: 150, text: NAME, style: 'heading' });
        logo.ui.y = -300;
        game.tween.to(logo.ui, { y: 70 }, { duration: 0.8, ease: 'easeOutBounce' });
        const sub = game.text('El debate presidencial que se gana susurrando', W / 2, 250, { size: 28, font: 'sans-bold', color: '#ffffff', stroke: { color: '#000000', width: 4 } });
        game.tween.from(sub, { alpha: 0 }, { duration: 1, delay: 0.6 });

        // Two candidates trading words at their podiums.
        const left = game.spawn({ id: 'cover-left', texture: 'cand-exagerado', x: 200, y: 430, height: PORTRAIT_H, layer: 'world', z: 1 });
        const right = game.spawn({ id: 'cover-right', texture: 'rival-populista', x: 1080, y: 430, height: PORTRAIT_H, layer: 'world', z: 1 });
        game.spawn({ id: 'cover-podium', texture: 'podium', x: 200, y: 590, layer: 'world', z: 2 });
        game.spawn({ id: 'cover-podium', texture: 'podium', x: 1080, y: 590, layer: 'world', z: 2 });
        const fans = Array.from({ length: FANS }, (_, i) => game.spawn({ id: 'fan', texture: `fan${i % FAN_KINDS}`, frame: FAN_IDLE[0], x: FAN_W / 2 + i * (W - FAN_W) / (FANS - 1), y: FAN_Y + (i % 2) * 8, layer: 'front', z: 5 }));

        let starting = false;
        const start = (): void => {
            if (starting) return;
            starting = true;
            game.sound.play('whoosh');
            newCampaign(PLAYERS[0]!.id);
            void game.assets.load(assets, { pack: 'game' }).then(() => game.transition.go('calibration', { kind: 'iris', color: '#1f4e8c', duration: 0.7 }));
        };
        game.ui.button({ anchor: 'center', y: 60, h: 100, text: 'Jugar', style: 'good', icon: 'play', onClick: start });
        game.ui.button({ anchor: 'center', y: 160, h: 64, text: 'Cómo jugar', style: 'blue', onClick: () => { if (!starting) void game.transition.go('howto', { kind: 'fade', color: '#000000' }); } });
        game.text('Parodia. Personajes ficticios: cualquier parecido con políticos reales es pura sátira.', W / 2, 600, { size: 16, color: '#dddddd', stroke: { color: '#000000', width: 3 } });

        let t = 0, flash = 0, confetti = 1.5;
        game.step('title', dt => {
            t += dt; flash -= dt; confetti -= dt;
            const leftTalks = Math.floor(t / 1.5) % 2 === 0;
            pose(left, leftTalks ? 1 : 0, t);
            pose(right, leftTalks ? 0 : 1, t);
            fans.forEach((f, i) => f.setFrame(FAN_IDLE[(Math.floor(t * FAN_FPS) + i) % FAN_IDLE.length]!));
            if (flash <= 0) {
                flash = FLASH_EVERY * game.rng.between(0.5, 1.5);
                const f = game.rng.pick(fans);
                game.particles.burst({ x: f.x, y: f.y - 30, count: 6, layer: 'front', frame: 'particle:flare', blend: 'add', speed: [10, 40], lifespan: [0.15, 0.3], color: ['#ffffff', '#fff3b0'] });
            }
            if (confetti <= 0) {
                confetti = CONFETTI_EVERY;
                game.particles.effect('confetti', { x: game.rng.between(300, 980), y: 120, layer: 'front' });
                fans.forEach((f, i) => game.tween.to(f, { y: f.y - 12 }, { duration: 0.15, yoyo: true, loop: 2, delay: (i % 5) * 0.05 }));
            }
            if (game.input.keyPressed('Space') || game.input.keyPressed('Enter')) start();
        });
    },
    exit(): void { stopMusic(); },
};
