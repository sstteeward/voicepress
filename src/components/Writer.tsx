import { useState } from 'react';
import { apiRequest } from '../utils/usage';
import { emotions } from '../utils/delivery';
export const templates: Record<string, string> = {
  'Facebook Reels':
    'Alam mo ba ang nangyari sa [lugar]?\n\nNagsimula ang lahat noong [pangyayari]. Akala namin [inaasahan].\n\nPero nang [pagbubunyag], saka namin naintindihan ang lahat.',
  'YouTube Shorts':
    'What if [question]? Here is how to test it in under a minute.\n\nFirst, [step one]. Next, [step two]. Watch what happens when [result].\n\nTry it yourself and tell me what you notice.',
  TikTok:
    'POV: [situation]. I thought [expectation].\n\nThen [unexpected twist].\n\nWould you have done the same?',
  'Filipino storytelling':
    'Tuwing sasapit ang dapithapon, lagi akong pinapaalalahanan ni Lola tungkol sa [lugar].\n\nIsang gabi, [pangyayari]. [pause 1s] Doon ko lang naunawaan kung bakit.\n\nHanggang ngayon, [aral].',
  'Educational narration':
    'Today we will learn [concept]. Imagine [analogy].\n\nHere is an example. [worked example]\n\nPause and try [exercise]. The key idea is [takeaway].',
  'Horror stories':
    'The knocking began at exactly 3:17. [pause 1s] Three slow taps against the glass.\n\nI pulled the curtain aside. [pause 2s] That was when I remembered I lived on the twelfth floor.',
  Podcasts:
    'A: Welcome to [show]. Today we are asking [question].\nB: Let me start with a story about [topic].\nA: What changed your mind?\nB: [answer]\nA: Thanks for joining us. Next time, [preview].',
  Audiobooks:
    'Chapter One. [Title]\n\n[pause 1s] The road to [place] had changed since [character] last saw it.\n\n[opening scene]\n\nBy morning, nothing would be the same.',
  'Commercial advertisements':
    'Tired of [problem]? Meet [product].\n\nWith [feature], you can [benefit].\n\nVisit [website] today to [call to action].',
};
const actions = [
  'Generate from topic',
  'Correct grammar and spelling',
  'Rewrite',
  'Summarize',
  'Translate',
  'Suggest emotion and pauses',
];
export function Writer({
  source,
  cast,
  apply,
}: {
  source: string;
  cast: string[];
  apply: (text: string, emotion: string, dialogue: boolean) => void;
}) {
  const [action, setAction] = useState(source.trim() ? actions[1] : actions[0]),
    [prompt, edit] = useState(source);
  const [style, direct] = useState(''),
    [language, lang] = useState('Same as source'),
    [pending, wait] = useState(false);
  const [result, review] = useState(''),
    [emotion, setEmotion] = useState(''),
    [error, fail] = useState('');
  const [format, choose] = useState(''),
    [dialogue, mode] = useState(!!cast.length);
  async function request() {
    wait(true);
    fail('');
    review('');
    try {
      const res = await apiRequest('/api/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          language,
          style,
          format,
          cast: dialogue ? cast : [],
          text: prompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      review(data.text);
      setEmotion(emotions.includes(data.emotion) ? data.emotion : '');
    } catch (err) {
      fail(String(err));
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset disabled={pending} className="grid min-w-0 gap-4">
      <label>
        Local templates
        <select
          value={format}
          onChange={(e) => {
            const key = e.target.value;
            choose(key);
            review(templates[key] || '');
            mode(key === 'Podcasts' || !!cast.length);
            setEmotion('');
          }}
        >
          <option value="">Choose a starting point</option>
          {Object.keys(templates).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          AI tool
          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              review('');
            }}
          >
            {actions.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Target language
          <input list="langs" value={language} onChange={(e) => lang(e.target.value)} />
          <datalist id="langs">
            {['Filipino', 'Taglish', 'English', 'Spanish', 'German', 'French', 'Japanese'].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </datalist>
        </label>
      </div>
      <label>
        Topic or original text
        <textarea rows={5} maxLength={20000} value={prompt} onChange={(e) => edit(e.target.value)} />
      </label>
      <label>
        Audience, tone, duration or instructions
        <input
          maxLength={500}
          value={style}
          onChange={(e) => direct(e.target.value)}
          placeholder="A 60-second mystery for young adults"
        />
      </label>
      <button className="primary" disabled={!prompt.trim()} onClick={request}>
        {pending ? 'Writing…' : 'Generate suggestion with Gemini'}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <label>
            Review before applying
            <textarea rows={7} value={result} onChange={(e) => review(e.target.value)} />
          </label>
          {emotion && (
            <label>
              {dialogue ? 'Cast emotion' : 'Narrator emotion'}
              <select value={emotion} onChange={(e) => setEmotion(e.target.value)}>
                {emotions.map((e) => (
                  <option key={e}>{e}</option>
                ))}
              </select>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => navigator.clipboard.writeText(result)}>Copy</button>
            <button
              disabled={!result.trim() || result.length > 12000}
              className="primary"
              onClick={() => apply(result, emotion, dialogue)}
            >
              Apply to {dialogue ? 'dialogue' : 'script'}
            </button>
          </div>
          {result.length > 12000 && <p>Shorten the result to 12,000 characters.</p>}
        </>
      )}
    </fieldset>
  );
}
