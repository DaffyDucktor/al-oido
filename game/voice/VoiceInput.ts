/**
 * Voice commands through the Web Speech API (Chrome and Edge; Firefox has none). Results arrive from the browser
 * between steps, so they are queued here and the debate drains them in its step with takeCommands(): game logic
 * stays on the game clock. This is the game's only door to SpeechRecognition.
 */
import { game } from '../engine.js';

export type Command = 'ataca' | 'defiende' | 'promete' | 'evade' | 'tema' | 'sonrie' | 'datos' | 'calma';

export const COMMANDS: Command[] = ['ataca', 'defiende', 'promete', 'evade', 'tema', 'sonrie', 'datos', 'calma'];
export const COMMAND_NAMES: Record<Command, string> = {
    ataca: 'Ataca', defiende: 'Defiende', promete: 'Promete', evade: 'Evade',
    tema: 'Cambia de tema', sonrie: 'Sonríe', datos: 'Cita datos', calma: 'Calma',
};

const LANG = 'es-PE';
// Word stems, matched on accent-free lowercase text: "atácalo", "ataque", "defiéndete", "sonría" all land.
const SYNONYMS: [Command, RegExp][] = [
    ['ataca', /\batac\w*|\bataque\w*/g],
    ['defiende', /\bdefien\w*|\bdefens\w*|\bdefend\w*/g],
    ['promete', /\bpromet\w*|\bpromes\w*/g],
    ['evade', /\bevad\w*|\besquiv\w*/g],
    ['tema', /\btema\b|\bcambia\w*/g],
    ['sonrie', /\bsonri\w*|\bsonrisa\w*/g],
    ['datos', /\bdatos?\b|\bcifras?\b|\bcita\b/g],
    ['calma', /\bcalm\w*|\btranquil\w*/g],
];

type Alt = { transcript: string };
type Result = { 0: Alt; length: number; isFinal: boolean };
type ResultEvent = { resultIndex: number; results: { length: number; [i: number]: Result } };
type Recognizer = {
    lang: string; continuous: boolean; interimResults: boolean;
    onresult: ((e: ResultEvent) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
    start(): void; stop(): void;
};
type RecognizerClass = new () => Recognizer;
// Newer Chrome can recognise on the device, without the online service: SpeechRecognition.available()/install()
// and an instance's processLocally. Older browsers have none of it, so every piece is optional.
type LocalOptions = { langs: string[]; processLocally: boolean };
type LocalApi = { available?: (o: LocalOptions) => Promise<string>; install?: (o: LocalOptions) => Promise<boolean> };
const LOCAL_LANGS = [LANG, 'es-ES', 'es-US', 'es'];

export type VoiceStatus = 'off' | 'listening' | 'unsupported' | 'denied';

const queue: Command[] = [];
let recognizer: Recognizer | null = null;
let wanted = false;
let status: VoiceStatus = 'off';
let heard = '';
let speechError = '';
/** The recognizer's last error in words, or ''. */
export function voiceProblem(): string { return speechError; }
const SPEECH_ERRORS: Record<string, string> = {
    'not-allowed': 'Permite el micrófono para dar órdenes con la voz.',
    'service-not-allowed': 'No se pueden reconocer órdenes de voz aquí. Usa las teclas 1-8.',
    network: 'No se pueden reconocer órdenes de voz. Usa las teclas 1-8.',
    'audio-capture': 'No se encuentra el micrófono.',
};
// How many commands each result (by index) has already sent, so a growing interim transcript sends each once.
const sent = new Map<number, number>();
let triedLocal = false;

/** Switch the recognizer to on-device recognition, downloading Spanish once if needed. False when it can't. */
async function goLocal(Rec: RecognizerClass, r: Recognizer): Promise<boolean> {
    const api = Rec as unknown as LocalApi;
    if (!api.available) return false;
    for (const lang of LOCAL_LANGS) {
        const opts = { langs: [lang], processLocally: true };
        let state = await api.available(opts).catch(() => 'unavailable');
        if ((state === 'downloadable' || state === 'downloading') && api.install) {
            speechError = 'Descargando el reconocimiento de voz…';
            state = (await api.install(opts).catch(() => false)) ? 'available' : state;
        }
        if (state !== 'available') continue;
        r.lang = lang;
        (r as Recognizer & { processLocally?: boolean }).processLocally = true;
        speechError = '';
        wanted = true;
        try { r.start(); running = true; } catch { /* still stopping: onend restarts it */ }
        status = 'listening';
        return true;
    }
    return false;
}

export function voiceStatus(): VoiceStatus { return status; }
/** The last thing the recognizer heard, for the screen. */
export function lastHeard(): string { return heard; }

/** Every command recognised in a piece of text, in the order spoken. Exported for the self-check below. */
export function parseCommands(text: string): Command[] {
    const plain = text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const found: { at: number; cmd: Command }[] = [];
    for (const [cmd, re] of SYNONYMS) for (const m of plain.matchAll(re)) found.push({ at: m.index ?? 0, cmd });
    // "cita datos" / "cambia de tema" are one command, not two
    return found.sort((a, b) => a.at - b.at).map(f => f.cmd).filter((c, i, all) => !(i > 0 && c === all[i - 1]));
}

/** Start listening. Returns false where the browser has no speech recognition. */
export function startVoice(): boolean {
    const g = globalThis as unknown as { SpeechRecognition?: RecognizerClass; webkitSpeechRecognition?: RecognizerClass };
    const Rec = g.SpeechRecognition ?? g.webkitSpeechRecognition;
    if (!Rec) { status = 'unsupported'; return false; }
    wanted = true;
    if (recognizer) return true;
    const r = new Rec();
    r.lang = LANG; r.continuous = true; r.interimResults = true;
    r.onresult = e => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
            const res = e.results[i]!;
            heard = res[0].transcript.trim();
            speechError = ''; netFails = 0; restartDelay = RESTART_S;
            const cmds = parseCommands(heard);
            const done = sent.get(i) ?? 0;
            for (const c of cmds.slice(done)) queue.push(c);
            sent.set(i, Math.max(done, cmds.length));
        }
    };
    r.onerror = e => {
        // 'no-speech' and 'aborted' are Chrome's routine pauses: onend restarts, nothing to tell the player.
        if (e.error === 'no-speech' || e.error === 'aborted') return;
        // The online service drops now and then mid-game: keep retrying it (onend does), and after a few drops in a
        // row try recognising on the device instead. Never give up while the game wants the voice.
        if (e.error === 'network') {
            netFails++;
            // Retries slow down while it keeps failing; after a few, say why instead of "reconnecting" forever.
            restartDelay = Math.min(RESTART_MAX_S, RESTART_S * 2 ** netFails);
            speechError = netFails >= NET_FAILS_GIVE_UP ? noServiceHint() : 'Reconectando el reconocimiento de voz…';
            if (netFails >= NET_FAILS_BEFORE_LOCAL && !triedLocal) {
                triedLocal = true;
                wanted = false;
                void goLocal(Rec, r).then(ok => { if (!ok) { wanted = true; restart(r); } });
            }
            return;
        }
        if (SPEECH_ERRORS[e.error]) speechError = SPEECH_ERRORS[e.error]!;
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { status = 'denied'; wanted = false; }
    };
    // Chrome ends a session after a silence or an error; keep it going while the game wants it.
    r.onend = () => { sent.clear(); running = false; if (wanted) restart(r); else status = status === 'denied' ? 'denied' : 'off'; };
    try { r.start(); running = true; status = 'listening'; } catch { status = 'unsupported'; return false; }
    recognizer = r;
    return true;
}

const NET_FAILS_BEFORE_LOCAL = 3, NET_FAILS_GIVE_UP = 5;

/** Why Google's speech service can't be reached here, as far as the browser tells. Brave, Opera, Vivaldi and apps
 * built on Chromium expose the API but have no access to Google's service, so it always fails with 'network'. */
function noServiceHint(): string {
    const nav = (typeof navigator === 'undefined' ? {} : navigator) as { userAgent?: string; brave?: unknown };
    const ua = nav.userAgent ?? '';
    const other = nav.brave ? 'Brave' : /OPR\//.test(ua) ? 'Opera' : /Vivaldi/.test(ua) ? 'Vivaldi' : /Electron/.test(ua) ? 'esta app' : '';
    return other ? `${other} no tiene reconocimiento de voz: abre el juego en Google Chrome o Microsoft Edge. Mientras, usa las teclas 1-8.`
        : 'Sin conexión con el reconocimiento de voz de Google (¿VPN, firewall o internet?). Usa las teclas 1-8.';
}
const RESTART_S = 0.3, RESTART_MAX_S = 5;
let netFails = 0, restartDelay = RESTART_S, running = false, restartTimer: { done: boolean } | null = null;

/** Start the recognizer again after a short pause (an instant start right after onend can throw in Chrome), backing
 * off while it keeps failing, so a dropped session never leaves the voice silently dead. */
function restart(r: Recognizer): void {
    if (restartTimer && !restartTimer.done) return;
    restartTimer = game.after(restartDelay, () => {
        if (!wanted || running) return;
        try { r.start(); running = true; status = 'listening'; }
        catch (e) {
            if ((e as { name?: string }).name === 'InvalidStateError') { running = true; status = 'listening'; return; }   // already running
            restartDelay = Math.min(RESTART_MAX_S, restartDelay * 2); restartTimer = null; restart(r);
        }
    });
}

/** Called every step while the voice matters: revives the recognizer if a restart was lost (timers end with their
 * scene) or Chrome dropped it without an onend. */
export function keepVoice(): void { if (recognizer && wanted && !running) restart(recognizer); }

/** The commands heard since the last call, oldest first. */
export function takeCommands(): Command[] {
    return queue.splice(0, queue.length);
}

/** The commands waiting, without taking them. */
export function queuedCommands(): readonly Command[] { return queue; }

/** Forget anything heard so far (between turns, so a late word doesn't land in the next one). */
export function clearCommands(): void { queue.length = 0; }

// Self-check of the parser: the synonyms the design lists, and two-word commands counted once.
const check = (text: string, want: string): void => {
    const got = parseCommands(text).join(',');
    if (got !== want) throw new Error(`parseCommands("${text}") = ${got}, expected ${want}`);
};
check('¡Atácalo!', 'ataca');
check('ataque y luego defiéndete', 'ataca,defiende');
check('cambia de tema', 'tema');
check('cita datos', 'datos');
check('sonría, promete algo', 'sonrie,promete');
