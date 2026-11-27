/**
 * The microphone's volume and pitch, live, through the Web Audio API (an AnalyserNode). The game reads it each step
 * with sample(); calibration (scenes/Calibration.ts) sets the quiet, speaking and shouting levels that turn a raw
 * level into energy() from 0 (whisper) to 1 (shout). The game's only door to getUserMedia.
 */
const FFT = 2048;
const MIN_PITCH = 80, MAX_PITCH = 600;   // Hz: the range of a speaking voice
const PITCH_CLARITY = 0.85;               // autocorrelation peak a pitch must reach to count

let analyser: AnalyserNode | null = null;
let audio: AudioContext | null = null;
let rate = 48000;
const buf = new Float32Array(FFT);

/** What calibration measured: the room's quiet, a spoken phrase, a shout, and the voice's normal pitch. */
export const calib = { floor: 0.01, voice: 0.06, shout: 0.25, pitch: 160, done: false };

export function micReady(): boolean { return analyser !== null; }

const MIC_ERRORS: Record<string, string> = {
    NotAllowedError: 'Permiso de micrófono denegado: permítelo en el candado junto a la dirección.',
    NotFoundError: 'No hay ningún micrófono conectado.',
    NotReadableError: 'Otro programa está usando el micrófono. Ciérralo y vuelve a intentar.',
    SecurityError: 'No se puede usar el micrófono en esta página.',
};
let micError = '';
/** Why the microphone failed, in words for the player, or '' when it didn't. */
export function micProblem(): string { return micError; }

/** Ask for the microphone. False when there is none, or the player said no (micProblem() says which). */
export async function startMic(): Promise<boolean> {
    if (analyser) return true;
    const media = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
    if (!media?.getUserMedia) { micError = MIC_ERRORS.SecurityError!; return false; }
    try {
        // The browser's own gain control stays on: with it off, most Windows microphones read almost silent.
        const stream = await media.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        const ctx = new AudioContext();
        void ctx.resume();   // not awaited: without a recent click it waits for one instead of failing
        rate = ctx.sampleRate;
        const a = ctx.createAnalyser();
        a.fftSize = FFT;
        ctx.createMediaStreamSource(stream).connect(a);
        analyser = a;
        audio = ctx;
        // Unplugged, the device switched or the tab lost it: say so, and let the debate offer the button again.
        for (const track of stream.getAudioTracks()) track.onended = () => { analyser = null; audio = null; void ctx.close(); micError = 'Se desconectó el micrófono. Pulsa «Activar micrófono».'; };
        micError = '';
        return true;
    } catch (e) {
        const name = (e as { name?: string }).name ?? '';
        micError = MIC_ERRORS[name] ?? `No se pudo abrir el micrófono (${name || String(e)}).`;
        return false;
    }
}

/** The level (RMS, 0..1) and pitch in Hz (0 when it is not a clear voice) right now. */
export function sample(): { level: number; pitch: number } {
    if (!analyser) return { level: 0, pitch: 0 };
    if (audio?.state === 'suspended') void audio.resume();   // the browser pauses audio after a tab switch
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < FFT; i++) sum += buf[i]! * buf[i]!;
    const level = Math.sqrt(sum / FFT);
    return { level, pitch: level > calib.floor * 2 ? pitchOf(buf, rate) : 0 };
}

/** 0 at the room's quiet, about 0.4 at a normal phrase, 1 at the calibrated shout. */
export function energy(level: number): number {
    const e = (level - calib.floor) / Math.max(0.001, calib.shout - calib.floor);
    return Math.max(0, Math.min(1, e));
}

/** Pitch by normalised autocorrelation: the lag where the wave best matches itself. */
export function pitchOf(data: Float32Array, sampleRate: number): number {
    const minLag = Math.floor(sampleRate / MAX_PITCH), maxLag = Math.floor(sampleRate / MIN_PITCH);
    const n = data.length - maxLag;
    let bestLag = 0, best = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
        let xy = 0, xx = 0, yy = 0;
        for (let i = 0; i < n; i += 2) { const a = data[i]!, b = data[i + lag]!; xy += a * b; xx += a * a; yy += b * b; }
        const r = xy / Math.sqrt(xx * yy + 1e-12);
        if (r > best) { best = r; bestLag = lag; }
    }
    return best >= PITCH_CLARITY && bestLag > 0 ? sampleRate / bestLag : 0;
}

// Self-check: a 200 Hz sine reads as 200 Hz (within a few Hz).
{
    const sr = 16000, wave = new Float32Array(FFT);
    for (let i = 0; i < FFT; i++) wave[i] = Math.sin(2 * Math.PI * 200 * i / sr);
    const p = pitchOf(wave, sr);
    if (Math.abs(p - 200) > 5) throw new Error(`pitchOf: 200 Hz read as ${p}`);
}
