import { game } from './engine.js';
import data from './data/candidates.json';
import lines from './data/lines.json';
import type { Command } from './voice/VoiceInput.js';

export type PlayerDef = (typeof data.players)[number];
export type RivalDef = (typeof data.rivals)[number];
export type RivalMove = Command | 'expone';

export const PLAYERS = data.players;
export const RIVALS = data.rivals;

// How the candidate (El Experimentado) bends an order: it multiplies its main effect.
const EXAGERADO_PROMISE = 2;       // approval from a promise, and coherence it costs
const EXAGERADO_ATTACK = 1.3;

/** How strongly the candidate carries out a command (1 is as given). */
export function strength(cmd: Command): number {
    if (cmd === 'promete') return EXAGERADO_PROMISE;
    if (cmd === 'ataca') return EXAGERADO_ATTACK;
    return 1;
}

/** What the player's candidate says for a command. */
export function playerLine(c: PlayerDef, cmd: Command | 'silencio' | 'absurdo', promise?: string): string {
    const own = (lines as Record<string, Record<string, string[]>>)[c.id]?.[cmd];
    if (cmd === 'promete' && promise) return own ? `${promise} ${game.rng.pick(own)}` : promise;
    return game.rng.pick(own ?? lines.player[cmd as keyof typeof lines.player] ?? lines.player.silencio);
}

export function rivalLine(move: RivalMove): string {
    return game.rng.pick(lines.rival[move as keyof typeof lines.rival] ?? lines.rival.evade);
}

// The rival: a state machine with weighted chances, after the design (no complex AI needed).
export type RivalState = 'confiado' | 'parejo' | 'acorralado';

export function rivalState(rival: number, player: number): RivalState {
    if (rival >= player + 5) return 'confiado';
    if (rival <= player - 8) return 'acorralado';
    return 'parejo';
}

/** The rival's move this round: exposes you when it can, otherwise picks by archetype, state and your last move. */
export function rivalMove(r: RivalDef, state: RivalState, canExpose: boolean, playerAttacked: boolean): RivalMove {
    if (canExpose) return 'expone';
    const w: Record<string, number> = { ...r.weights };
    if (state === 'acorralado') { w.ataca! *= 2; w.promete! *= 1.5; }
    if (state === 'confiado') { w.sonrie! *= 2; w.evade! *= 1.5; }
    if (playerAttacked) w.ataca! *= 1.5;
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    let roll = game.rng.between(0, total);
    for (const [move, weight] of Object.entries(w)) { roll -= weight; if (roll <= 0) return move as Command; }
    return 'evade';
}
