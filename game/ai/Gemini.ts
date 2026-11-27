import { game } from '../engine.js';

/**
 * Optional lines written live by Google's Gemini (free tier, the player's own API key from aistudio.google.com).
 * The rules never wait on it: the scene shows the scripted line at once and swaps in Gemini's when it arrives.
 * Without a key, or when it fails or is slow, the scripted line simply stays.
 */
// Tried in order; the first that answers is kept for the session.
const MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];
const TIMEOUT_S = 10;  // game-clock seconds; a line that lands late only replaces its bubble if nothing was said since
const MAX_CHARS = 150;
const KEY_SAVE = 'geminiKey';

let model = 0, noThinking = true;
let lastError = '';

export const geminiKey = (): string => game.save.read(KEY_SAVE, '');
export const setGeminiKey = (key: string): void => game.save.write(KEY_SAVE, key.trim());
export const geminiOn = (): boolean => geminiKey().length > 0;
/** Why the last call failed, in words, or ''. */
export const geminiProblem = (): string => lastError;

const STYLE = 'Eres guionista de un videojuego satírico de debates presidenciales ficticios (parodia, sin nombrar países ni políticos reales). ' +
    'Responde SOLO con la frase que dice el personaje, en español latinoamericano, máximo 22 palabras, sin comillas, sin acotaciones, humor político ligero y apto para todo público.';

/** One line from Gemini for this prompt, or null (no key, error, or too slow). */
export async function geminiLine(prompt: string): Promise<string | null> {
    const key = geminiKey();
    if (!key || typeof fetch === 'undefined') return null;
    while (model < MODELS.length) {
        const ctrl = new AbortController();
        const timer = game.after(TIMEOUT_S, () => ctrl.abort());
        try {
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELS[model]}:generateContent`, {
                method: 'POST', signal: ctrl.signal,
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: STYLE }] },
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 1.1, ...(noThinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
                }),
            });
            if (res.status === 404) { model++; continue; }   // this model isn't offered any more: try the next
            if (!res.ok) {
                const why = ((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? '';
                // A model that must think rejects thinkingBudget 0: ask again without it.
                if (res.status === 400 && noThinking && /thinking/i.test(why)) { noThinking = false; continue; }
                lastError = /API key/i.test(why) || res.status === 403 ? 'Clave de Gemini no válida (revisa que esté completa).'
                    : res.status === 429 ? 'Gemini: límite gratuito alcanzado por ahora, se usan frases del guion.'
                    : `Gemini respondió ${res.status}: ${why.slice(0, 90)}`;
                return null;
            }
            const data = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
            const text = (data.candidates?.[0]?.content?.parts ?? []).map(p => p.text ?? '').join('').replace(/["«»*\n]/g, ' ').replace(/\s+/g, ' ').trim();
            lastError = '';
            return text ? text.slice(0, MAX_CHARS) : null;
        } catch (e) {
            lastError = ctrl.signal.aborted ? `Gemini no respondió en ${TIMEOUT_S} s (¿internet lento?).`
                : `No se pudo conectar con Gemini: ${(e as Error).message || e} (¿bloqueador, VPN o firewall?).`;
            return null;
        } finally {
            timer.cancel();
        }
    }
    lastError = 'Ningún modelo de Gemini disponible.';
    return null;
}
