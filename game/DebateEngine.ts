import { game } from './engine.js';
import qdata from './data/questions.json';
import { PLAYERS, playerLine, RIVALS, rivalLine, rivalMove, rivalState, strength, type PlayerDef, type RivalDef, type RivalMove } from './Candidate.js';
import type { Command } from './voice/VoiceInput.js';

/**
 * The debate's rules: the four meters, how each order and the rival's moves change them, the grade of an answer
 * against the moderator's question, the memory of contradictions, and the campaign around the debates.
 * Scenes call these and show what comes back; nothing here draws.
 */
export const DEBATES = 3;             // debates in a campaign
export const ROUNDS = 4;              // one per topic
const BASE_TURN_TIME = 7;             // seconds to whisper, from the design's 5-8
const START_APPROVAL = 50, START_COHERENCE = 100, START_CRED = 60;

const GRADE_BONUS = { ideal: 6, ok: 2, neutral: 0, bad: -6 };
const ATTACK_DAMAGE = 6, ATTACK_CHAOS = 10, AGGRESSIVE_PENALTY = 3;
const PROMISE_GAIN = 7, PROMISE_COHERENCE = 8, PROMISE_CRED = 3;
const CONTRADICTION_APPROVAL = 10, CONTRADICTION_COHERENCE = 15;
const INVENT_CHANCE = 0.25, INVENT_CRED = 15, INVENT_APPROVAL = 5;
const EVADE_REPEAT = 2, EVADE_NOTICED = 4;
const CALM_CHAOS = 30, CALM_DAMPEN = 0.8;
const SHOUT_ENERGY = 0.75, SHOUT_CHAOS_PER_S = 12, CMD_CHAOS = 14, MIC_UPGRADE_CHAOS = 0.6;
const SERENE_ENERGY = 0.25;
const ABSURD_APPROVAL = 10, ABSURD_CHAOS_AFTER = 50;
const SILENCE_PENALTY = 4, NERVES_PENALTY = 3;
const RIVAL_ATTACK = 6, SHIELD = 0.4, RIVAL_GRADE = 3;

export type Question = (typeof qdata.questions)[number];
export type Note = { text: string; good: boolean };
export type UpgradeId = 'mic' | 'tiempo' | 'imagen' | 'factcheck' | 'coach' | 'triple';

export const UPGRADES: Record<UpgradeId, { name: string; desc: string }> = {
    mic: { name: 'Micrófono de asesor', desc: 'Gritar sube 40% menos el descontrol.' },
    tiempo: { name: 'Más tiempo de reacción', desc: '+3 segundos para susurrar cada turno.' },
    imagen: { name: 'Asesor de imagen', desc: '+10 credibilidad y sonrisas 50% más eficaces.' },
    factcheck: { name: 'Equipo de verificación', desc: 'Tu candidato ya no inventa cifras.' },
    coach: { name: 'Coach de oratoria', desc: '+15 de coherencia al empezar cada debate.' },
    triple: { name: 'Tercer susurro', desc: 'Un comando más por turno (3 en vez de 2).' },
};

const clamp = (v: number): number => Math.max(0, Math.min(100, v));

/** The whole run in one object: the campaign, and the debate being played. */
export const run = {
    candidate: PLAYERS[0]! as PlayerDef,
    debate: 0,
    upgrades: [] as UpgradeId[],
    stances: [] as { stance: string; debate: number; round: number }[],
    wins: 0,
    rival: RIVALS[0]! as RivalDef,
    round: 0,
    questions: [] as Question[],
    approval: START_APPROVAL, rivalApproval: START_APPROVAL,
    coherence: START_COHERENCE, chaos: 0, cred: START_CRED,
    shield: false, dampen: false, rivalAttacked: false, playerAttacked: false,
    pending: [] as { kind: 'contra' | 'invent'; text: string }[],
    firsts: [] as Command[],
    counts: {} as Partial<Record<Command, number>>,
    attackStreak: 0,
    highlights: [] as string[],
    outcome: null as 'win' | 'lose' | null,
    scandal: false,
};

const has = (u: UpgradeId): boolean => run.upgrades.includes(u);
export const turnTime = (): number => BASE_TURN_TIME + (has('tiempo') ? 3 : 0);
export const maxCommands = (): number => (has('triple') ? 3 : 2);
export const question = (): Question => run.questions[run.round]!;
export const topicName = (): string => (qdata.topicNames as Record<string, string>)[question().topic] ?? '';
const stanceName = (s: string): string => (qdata.stanceNames as Record<string, string>)[s] ?? s;

export function newCampaign(candidateId: string): void {
    run.candidate = PLAYERS.find(p => p.id === candidateId) ?? PLAYERS[0]!;
    run.debate = 0; run.upgrades = []; run.stances = []; run.wins = 0;
}

/** Sets up the current debate: its rival, one question per topic, and fresh meters. */
export function startDebate(): void {
    run.rival = RIVALS[run.debate % RIVALS.length]!;
    run.questions = qdata.topics.map(t => game.rng.pick(qdata.questions.filter(q => q.topic === t)));
    run.round = 0;
    run.approval = START_APPROVAL; run.rivalApproval = START_APPROVAL;
    run.coherence = clamp(START_COHERENCE + (has('coach') ? 15 : 0));
    run.cred = clamp(START_CRED + (has('imagen') ? 10 : 0));
    run.chaos = 0; run.shield = false; run.dampen = false; run.rivalAttacked = false; run.playerAttacked = false;
    run.pending = []; run.firsts = []; run.counts = {}; run.attackStreak = 0;
    run.highlights = []; run.outcome = null; run.scandal = false;
}

// ---- The rival's turn -------------------------------------------------------------------------------------------

export function rivalTurn(): { move: RivalMove; line: string; notes: Note[] } {
    const q = question(), notes: Note[] = [];
    const contra = run.pending.findIndex(p => p.kind === 'contra');
    const invent = run.pending.findIndex(p => p.kind === 'invent');
    const exposeAt = contra >= 0 ? contra : invent >= 0 && game.rng.chance(run.rival.id === 'tecnocrata' ? 0.8 : 0.5) ? invent : -1;
    const move = rivalMove(run.rival, rivalState(run.rivalApproval, run.approval), exposeAt >= 0, run.playerAttacked);
    run.rivalAttacked = move === 'ataca';
    let line = rivalLine(move);
    if (move === 'expone') {
        const [p] = run.pending.splice(exposeAt, 1);
        if (p) { expose(p, notes, `${run.rival.name} lo expone`); line = p.kind === 'contra' ? `¡Dijo que iba a ${p.text}! ¡Mentiroso!` : rivalLine('expone'); }
    } else if (move === 'ataca') {
        const dmg = RIVAL_ATTACK * (run.shield ? SHIELD : 1);
        run.approval = clamp(run.approval - dmg);
        notes.push({ text: run.shield ? `Defensa: solo -${dmg.toFixed(0)}` : `-${dmg} Aprobación`, good: run.shield });
        run.shield = false;
        run.rivalApproval = clamp(run.rivalApproval + 1);
    } else {
        const gain = { promete: 5, evade: q.uncomfortable ? 2 : 1, datos: 4, sonrie: q.serious ? 1 : 3 }[move as string] ?? 1;
        run.rivalApproval = clamp(run.rivalApproval + gain);
    }
    if (move !== 'expone') {
        if (q.ideal.includes(move)) run.rivalApproval = clamp(run.rivalApproval + RIVAL_GRADE);
        if (q.bad.includes(move)) run.rivalApproval = clamp(run.rivalApproval - RIVAL_GRADE);
    }
    run.playerAttacked = false;
    return { move, line, notes };
}

function expose(p: { kind: 'contra' | 'invent'; text: string }, notes: Note[], who: string): void {
    if (p.kind === 'contra') {
        run.approval = clamp(run.approval - CONTRADICTION_APPROVAL);
        run.coherence = clamp(run.coherence - CONTRADICTION_COHERENCE);
        notes.push({ text: '¡Contradicción expuesta!', good: false });
        run.highlights.push(`Ronda ${run.round + 1}: ${who}: tu candidato se contradijo (${p.text}).`);
    } else {
        run.cred = clamp(run.cred - INVENT_CRED);
        run.approval = clamp(run.approval - INVENT_APPROVAL);
        notes.push({ text: '¡Cifras inventadas!', good: false });
        run.highlights.push(`Ronda ${run.round + 1}: ${who}: tu candidato inventó cifras.`);
    }
    if (run.coherence <= 0) run.scandal = true;
}

// ---- The player's turn ------------------------------------------------------------------------------------------

function grade(cmd: Command): keyof typeof GRADE_BONUS {
    const q = question();
    let g: keyof typeof GRADE_BONUS = q.ideal.includes(cmd) ? 'ideal' : q.ok.includes(cmd) ? 'ok' : q.bad.includes(cmd) ? 'bad' : 'neutral';
    if (cmd === 'promete' && (g === 'bad' || g === 'neutral')) g = 'ok';   // he can always sell a promise
    // The ideal changes with the rounds before: the same opening twice in a row is old news.
    if (g === 'ideal' && run.round > 0 && run.firsts[run.round - 1] === cmd) g = 'ok';
    return g;
}

/**
 * Carries out an order at a voice energy (0 whisper .. 1 shout). `first` is the turn's first order, the one the
 * moderator's question grades.
 */
export function playerCommand(ordered: Command, energy: number, first: boolean): { cmd: Command; line: string; notes: Note[]; grade: keyof typeof GRADE_BONUS | null } {
    const c = run.candidate, q = question(), notes: Note[] = [];
    const before = run.approval;
    let graded: keyof typeof GRADE_BONUS | null = null;
    const cmd = ordered;
    const impact = (0.6 + 0.8 * energy) * (run.dampen ? CALM_DAMPEN : 1);
    run.dampen = false;
    const s = strength(cmd), credFactor = run.cred / START_CRED;
    run.counts[cmd] = (run.counts[cmd] ?? 0) + 1;
    run.chaos = clamp(run.chaos + CMD_CHAOS * energy * energy * (has('mic') ? MIC_UPGRADE_CHAOS : 1));
    if (cmd !== 'ataca') run.attackStreak = 0;
    let line = playerLine(c, cmd);

    if (cmd === 'ataca') {
        run.rivalApproval = clamp(run.rivalApproval - ATTACK_DAMAGE * impact * s);
        run.approval = clamp(run.approval + 1);
        run.chaos = clamp(run.chaos + ATTACK_CHAOS);
        run.attackStreak++;
        run.playerAttacked = true;
        if (run.attackStreak >= 2) { run.approval = clamp(run.approval - AGGRESSIVE_PENALTY * (run.attackStreak - 1)); notes.push({ text: 'Parece agresivo', good: false }); }
    } else if (cmd === 'defiende') {
        run.shield = true;
        run.approval = clamp(run.approval + 1);
        if (!run.rivalAttacked) { run.approval = clamp(run.approval - 2); notes.push({ text: 'Suena a excusa', good: false }); }
        else notes.push({ text: 'Escudo listo', good: true });
    } else if (cmd === 'promete') {
        const { stance, line: promise } = q.promise;
        line = playerLine(c, 'promete', promise);
        run.approval = clamp(run.approval + PROMISE_GAIN * impact * s * credFactor);
        run.coherence = clamp(run.coherence - PROMISE_COHERENCE * s);
        run.cred = clamp(run.cred - PROMISE_CRED);
        if (run.stances.some(x => x.stance === stance)) {
            notes.push({ text: 'Promesa coherente', good: true });
        } else {
            const against = run.stances.find(x => qdata.contradictions.some(([a, b]) => (a === stance && b === x.stance) || (b === stance && a === x.stance)));
            run.stances.push({ stance, debate: run.debate, round: run.round });
            if (against) {
                const when = against.debate === run.debate ? `ronda ${against.round + 1}` : `debate ${against.debate + 1}`;
                run.pending.push({ kind: 'contra', text: `${stanceName(against.stance)} en la ${when} y ahora ${stanceName(stance)}` });
                notes.push({ text: 'Quedó registrado...', good: false });
            }
        }
    } else if (cmd === 'evade') {
        if (q.uncomfortable) { run.approval = clamp(run.approval + 3); notes.push({ text: 'Esquivó la trampa', good: true }); }
        if ((run.counts.evade ?? 0) > EVADE_REPEAT) {
            run.approval = clamp(run.approval - EVADE_NOTICED); notes.push({ text: 'El público lo nota', good: false });
        }
    } else if (cmd === 'tema') {
        run.approval = clamp(run.approval + 3 * impact * s - (q.serious ? 2 : 0));
        run.coherence = clamp(run.coherence - 3);
    } else if (cmd === 'sonrie') {
        run.approval = clamp(run.approval + (q.serious ? 1 : 4) * s * (has('imagen') ? 1.5 : 1));
    } else if (cmd === 'datos') {
        run.cred = clamp(run.cred + 8 * s);
        run.approval = clamp(run.approval + 3 * impact * s * credFactor);
        const invents = has('factcheck') ? 0 : INVENT_CHANCE;
        if (game.rng.chance(invents)) run.pending.push({ kind: 'invent', text: 'cifras inventadas' });
    } else if (cmd === 'calma') {
        run.chaos = clamp(run.chaos - CALM_CHAOS);
        run.approval = clamp(run.approval + 1);
        run.dampen = true;
        notes.push({ text: 'Pierde energía', good: false });
    }

    if (first) {
        const g = grade(cmd);
        graded = g;
        run.firsts[run.round] = cmd;
        const bonus = GRADE_BONUS[g];
        run.approval = clamp(run.approval + bonus);
        if (g === 'ideal') notes.push({ text: '¡Respuesta ideal!', good: true });
        if (g === 'bad') { notes.push({ text: '¡Desastre!', good: false }); run.highlights.push(`Ronda ${run.round + 1}: "${line}" fue un desastre.`); }
    }
    if (energy < SERENE_ENERGY) { run.approval = clamp(run.approval + 1); notes.push({ text: 'Sereno, presidencial', good: true }); }
    const delta = run.approval - before;
    if (Math.abs(delta) >= 0.5) notes.unshift({ text: `${delta > 0 ? '+' : ''}${delta.toFixed(0)} Aprobación`, good: delta > 0 });
    if (run.coherence <= 0) run.scandal = true;
    return { cmd, line, notes, grade: graded };
}

/** A turn with no order: the candidate goes blank. */
export function silence(): { line: string; notes: Note[] } {
    run.approval = clamp(run.approval - SILENCE_PENALTY);
    run.attackStreak = 0;
    return { line: playerLine(run.candidate, 'silencio'), notes: [{ text: `-${SILENCE_PENALTY} Aprobación`, good: false }] };
}

/** Shouting while he talks heats him up. Returns his absurd line when the meter overflows, else null. */
export function voicePressure(energy: number, dt: number): string | null {
    if (energy > SHOUT_ENERGY) run.chaos = clamp(run.chaos + SHOUT_CHAOS_PER_S * dt * (has('mic') ? MIC_UPGRADE_CHAOS : 1));
    return checkChaos();
}

export function checkChaos(): string | null {
    if (run.chaos < 100) return null;
    run.chaos = ABSURD_CHAOS_AFTER;
    run.approval = clamp(run.approval - ABSURD_APPROVAL);
    const line = playerLine(run.candidate, 'absurdo');
    run.highlights.push(`Ronda ${run.round + 1}: perdió el control y gritó "${line}"`);
    return line;
}

/** A high, sustained pitch: the audience sees the nerves. */
export function nerves(): Note {
    run.approval = clamp(run.approval - NERVES_PENALTY);
    return { text: 'Se le notan los nervios', good: false };
}

/** Next round, or the end. True when the debate is over. */
export function endRound(): boolean {
    run.round++;
    if (run.round < ROUNDS && !run.scandal) return false;
    finishDebate();
    return true;
}

export function finishDebate(): void {
    // The moderator's closing fact-check catches what the rival didn't.
    for (const p of run.pending.filter(x => x.kind === 'contra')) expose(p, [], 'el moderador');
    run.pending = [];
    run.round = Math.min(run.round, ROUNDS - 1);
    if (run.scandal) run.highlights.push('Escándalo total: la coherencia llegó a cero.');
    run.outcome = !run.scandal && run.approval > run.rivalApproval ? 'win' : 'lose';
    if (run.outcome === 'win') {
        run.wins++;
    }
    game.save.write('best', Math.max(game.save.read('best', 0), run.wins));
}

/** After a won debate: the next one, with the upgrade chosen. */
export function nextDebate(upgrade: UpgradeId | null): void {
    if (upgrade && !run.upgrades.includes(upgrade)) run.upgrades.push(upgrade);
    run.debate++;
}

export const campaignOver = (): boolean => run.outcome === 'lose' || run.debate >= DEBATES - 1;
