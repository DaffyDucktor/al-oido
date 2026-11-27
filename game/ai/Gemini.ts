import { game } from '../engine.js';

/**
 * Optional lines written live by Google's Gemini (free tier, the player's own API key from aistudio.google.com).
 * The rules never wait on it: the scene shows the scripted line at once and swaps in Gemini's when it arrives.
 * Without a key, or when it fails or is slow, the scripted line simply stays.
 */
// Tried in order on every call: one that is retired (404) is dropped, one that is busy is skipped this time.
// Lite first: it answers in about a second, enough for a one-line quip; the bigger ones are often slow or busy.
const MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.8-flash'];
const TIMEOUT_S = 10;  // game-clock seconds; a line that lands late only replaces its bubble if nothing was said since
const MAX_CHARS = 150;
const KEY_SAVE = 'geminiKey';

const gone = new Set<string>();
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
    lastError = '';
    for (let i = 0; i < MODELS.length; i++) {
        const name = MODELS[i]!;
        if (gone.has(name)) continue;
        const ctrl = new AbortController();
        const timer = game.after(TIMEOUT_S, () => ctrl.abort());
        try {
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent`, {
                method: 'POST', signal: ctrl.signal,
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: STYLE }] },
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 1.1 },   // no thinkingConfig: newer models reject thinkingBudget 0
                }),
            });
            if (res.status === 404) { gone.add(name); continue; }   // retired for this key: never ask it again
            if (!res.ok) {
                const why = ((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? '';
                // Busy (503/500) or this model's free quota spent (429): another model may still answer.
                if (res.status >= 500 || res.status === 429) {
                    lastError = res.status === 429 ? 'Gemini: límite gratuito alcanzado por ahora, se usan frases del guion.' : 'Gemini está saturado ahora mismo, prueba en un rato.';
                    continue;
                }
                lastError = /API key/i.test(why) || res.status === 403 ? 'Clave de Gemini no válida (revisa que esté completa).'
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
    lastError ||= 'Ningún modelo de Gemini disponible para esta clave.';
    return null;
}
