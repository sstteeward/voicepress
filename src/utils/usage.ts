import { notify } from './production';
export type Usage = {
  at: number;
  path: string;
  status: number;
  model: string;
  attempts: number;
  input: number;
  output: number;
  measured: boolean;
};
export function price(x: Usage) {
  const multiplier = x.at >= Date.UTC(2027, 0, 1) ? 2 : 1;
  const [a, b] = x.model.includes('tts')
    ? [0.5 * multiplier, (x.model.includes('lite') ? 6 : 9) * multiplier]
    : x.model.includes('transcribe')
      ? [2, 12]
      : [1.5, 7.5];
  return (a * x.input + b * x.output) / 1e6;
}
export function usage(): Usage[] {
  try {
    return JSON.parse(localStorage.getItem('voicepress.usage') || '[]');
  } catch {
    return [];
  }
}
export async function apiRequest(path: string, init: RequestInit) {
  const engine = path.endsWith('narrate') ? JSON.parse(String(init.body)).engine : '';
  const model = path.includes('tts')
    ? engine === 'lite'
      ? 'gemini-3.8-flash-lite-tts'
      : 'gemini-3.8-flash-tts'
    : path.includes('transcribe')
      ? 'gemini-3.5-transcribe'
      : 'gemini-helium';
  let response: Response | undefined;
  try {
    response = await fetch(path, init);
    return response;
  } finally {
    try {
      const meter = JSON.parse(response?.headers.get('X-Voicepress-Usage') || '{}');
      const entry = {
        at: Date.now(),
        path,
        model,
        status: response?.status || 0,
        attempts: 0,
        input: 0,
        output: 0,
        measured: false,
        ...meter,
      };
      localStorage.setItem('voicepress.usage', JSON.stringify([entry, ...usage()].slice(0, 500)));
    } catch {
      notify('Could not save request history.');
    }
  }
}
