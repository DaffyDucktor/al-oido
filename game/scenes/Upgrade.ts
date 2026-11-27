import { game } from '../engine.js';
import { nextDebate, run, UPGRADES, type UpgradeId } from '../DebateEngine.js';

/** Between debates: pick one of three campaign upgrades you don't have yet. Keys 1-3 pick. */
const OFFERED = 3;

export const Upgrade = {
    name: 'upgrade',
    enter(): void {
        const W = game.screen.width, H = game.screen.height;
        game.background.picture('studio', 'cover');
        game.ui.label({ anchor: 'top', y: 30, w: 820, h: 100, text: 'Mejoras de campaña', style: 'heading' });
        game.text('Elige una para el próximo debate. Lo que prometiste sigue registrado.', W / 2, 160, { size: 22, color: '#ffffff', stroke: { color: '#000000', width: 3 } });
        const pool = (Object.keys(UPGRADES) as UpgradeId[]).filter(u => !run.upgrades.includes(u));
        const offer: UpgradeId[] = [];
        while (offer.length < OFFERED && pool.length) offer.push(pool.splice(game.rng.int(0, pool.length - 1), 1)[0]!);
        const pick = (u: UpgradeId | undefined): void => { nextDebate(u ?? null); game.scenes.go('debate'); };
        offer.forEach((u, i) => {
            const y = 250 + i * 130;
            game.ui.button({ anchor: 'center', y: y - H / 2, h: 70, text: `${i + 1} · ${UPGRADES[u].name}`, style: 'good', icon: 'star', onClick: () => pick(u) });
            game.text(UPGRADES[u].desc, W / 2, y + 50, { size: 19, color: '#f1c40f', stroke: { color: '#000000', width: 3 } });
        });
        if (!offer.length) game.ui.button({ anchor: 'center', h: 80, text: 'Siguiente debate', style: 'good', icon: 'play', onClick: () => pick(undefined) });
        game.step('upgrade', () => {
            offer.forEach((u, i) => { if (game.input.keyPressed(`Digit${i + 1}`)) pick(u); });
            if (!offer.length && game.input.keyPressed('Enter')) pick(undefined);
        });
    },
};
