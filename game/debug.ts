import { game } from './engine.js';
import { DEBATES, finishDebate, newCampaign, ROUNDS, run } from './DebateEngine.js';

/**
 * The game's debug controls (open with the backquote key, or `cheat` in `play`). Jumps start where a player would
 * find them; outcomes go through the debate's own rules.
 */
export function addDebugControls(): void
{
    game.inspect.state(() => ({ ...run, questions: run.questions.map(q => q.id), candidate: run.candidate.id, rival: run.rival.id }));
    game.cheats.add({
        name: 'screen',
        does: 'Go straight to a screen: title, calibration, debate, upgrade or result',
        args: 'name',
        run: name => { game.scenes.go(name ?? 'title'); return `screen ${name ?? 'title'}`; },
    });
    game.cheats.add({
        name: 'debate',
        does: 'Start debate n (1-3) of a new campaign',
        args: 'n',
        run: n => {
            newCampaign('exagerado');
            run.debate = Math.max(0, Math.min(DEBATES - 1, Number(n ?? 1) - 1));
            game.scenes.go('debate');
            return `debate ${run.debate + 1}`;
        },
    });
    game.cheats.add({
        name: 'round',
        does: 'Jump the current debate to round n (1-4); it starts at the next question',
        args: 'n',
        run: n => { run.round = Math.max(0, Math.min(ROUNDS - 1, Number(n ?? 1) - 1)); return `round ${run.round + 1}`; },
    });
    game.cheats.add({
        name: 'win',
        does: 'Win the current debate now (ends it ahead of the rival)',
        run: () => { run.approval = 80; run.rivalApproval = 30; run.scandal = false; finishDebate(); game.scenes.go('result'); return 'won'; },
    });
    game.cheats.add({
        name: 'lose',
        does: 'Lose the current debate now',
        run: () => { run.approval = 20; run.rivalApproval = 70; finishDebate(); game.scenes.go('result'); return 'lost'; },
    });
    game.cheats.add({
        name: 'chaos',
        does: 'Set Descontrol to 99: one shout or attack and he says something absurd',
        run: () => { run.chaos = 99; return 'chaos 99'; },
    });
}
