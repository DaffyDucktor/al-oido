import { game } from '../engine.js';
import { campaignOver, DEBATES, run } from '../DebateEngine.js';

/**
 * After a debate: won or lost, the final approval of both, the highlights ("tu candidato se contradijo en la ronda
 * 2") and the way on: campaign upgrades after a win, or back to the menu.
 * Enter or Space takes the first button.
 */
const MAX_HIGHLIGHTS = 5;

export const Result = {
    name: 'result',
    enter(): void {
        const W = game.screen.width;
        const won = run.outcome === 'win';
        const champion = won && run.debate === DEBATES - 1;
        game.background.gradient(won ? '#0b3d2e' : '#3d0b14', '#0a0a1a');
        game.sound.play(won ? 'fanfare' : 'boo');
        if (won) {
            game.sound.play('applause');
            game.particles.effect('confetti', { x: W / 2, y: 140, layer: 'front', scale: 1.4 });
            // A champion gets a fireworks show.
            if (champion) game.every(0.6, () => game.particles.effect('fireworks', { x: game.rng.between(150, W - 150), y: 640, layer: 'front' }));
        }
        const heading = champion ? '¡PRESIDENTE ELECTO!' : won ? '¡GANASTE EL DEBATE!' : run.scandal ? 'ESCÁNDALO TOTAL' : 'PERDISTE EL DEBATE';
        game.ui.label({ anchor: 'top', y: 24, w: 900, h: 110, text: heading, style: 'heading' });
        game.text(`${run.candidate.name}: ${run.approval.toFixed(0)}%   vs   ${run.rival.name}: ${run.rivalApproval.toFixed(0)}%`, W / 2, 170, { size: 30, font: 'sans-bold', color: '#ffffff', stroke: { color: '#000000', width: 4 } });
        game.text(`Coherencia ${run.coherence.toFixed(0)} · Credibilidad ${run.cred.toFixed(0)} · Debate ${run.debate + 1} de ${DEBATES}`, W / 2, 212, { size: 20, color: '#f1c40f' });

        game.text('MOMENTOS DESTACADOS', W / 2, 262, { size: 22, font: 'sans-bold', color: '#ffffff' });
        const moments = run.highlights.length ? run.highlights.slice(-MAX_HIGHLIGHTS) : ['Un debate limpio. Sospechosamente limpio.'];
        moments.forEach((h, i) => game.text(`• ${h}`, W / 2, 298 + i * 32, { size: 18, color: '#dddddd' }));

        const next = !campaignOver()
            ? (): void => game.scenes.go('upgrade')
            : (): void => game.scenes.go('title');
        game.ui.button({ anchor: 'center', y: 200, h: 84, text: !campaignOver() ? 'Siguiente debate' : 'Menú', style: 'good', icon: !campaignOver() ? 'play' : 'home', onClick: next });
        if (!won) game.ui.button({ anchor: 'center', y: 296, h: 64, text: 'Repetir debate', icon: 'restart', onClick: () => game.scenes.go('debate') });
        game.step('result', () => { if (game.input.keyPressed('Enter') || game.input.keyPressed('Space')) next(); });
    },
};
