import type {
  HostConfig,
  NarratorConfig,
  SampleTemplate,
  ScriptLength,
  ScriptTone,
  VoiceProfile,
  VoiceStylePreset,
} from '../types/studio';

export const STUDIO_COVER_URL =
  '/src/assets/images/studio_cover_editorial_1797896505457.jpg';

export const HOST_MAYA_AVATAR_URL =
  '/src/assets/images/host_maya_portrait_1797896504555.jpg';

export const HOST_DEVON_AVATAR_URL =
  '/src/assets/images/host_devon_portrait_1797896504742.jpg';

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: 'Kore',
    name: 'Kore',
    temperament: 'Warm & poised',
    register: 'Mid-high · Clear diction',
    description:
      'Balanced editorial delivery with calm confidence. Anchors feature articles and curious lead-host turns without sounding rushed.',
    bestFor: 'Lead host, magazine essays, briefings',
    sampleLine:
      'Quietly, cities are redesigning their streets around pedestrians instead of rush-hour traffic, and the early results are surprising.',
    recommendedStyle: 'Warm, articulate public-radio host with measured pacing',
  },
  {
    id: 'Puck',
    name: 'Puck',
    temperament: 'Bright & conversational',
    register: 'Mid · Nimble energy',
    description:
      'Quick, expressive cadence that brings lively back-and-forth energy to two-host conversations, banter, and reaction turns.',
    bestFor: 'Co-host banter, explainer dialogues, light essays',
    sampleLine:
      'Wait, pause right there. Are you telling me they rebuilt an entire transit corridor without adding a single new lane?',
    recommendedStyle: 'Enthusiastic, curious dialogue host with natural timing',
  },
  {
    id: 'Charon',
    name: 'Charon',
    temperament: 'Grounded & steady',
    register: 'Low-mid · Rich resonance',
    description:
      'Unhurried, textured warmth suited for late-evening radio, deep technical explainers, and reflective long-form narration.',
    bestFor: 'Documentary narration, late-night radio, science briefs',
    sampleLine:
      'By midnight, the observatory dome opens to dry desert air, and the first calibration exposures settle across the mirror.',
    recommendedStyle: 'Calm, thoughtful documentary narrator with gentle gravity',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    temperament: 'Crisp & direct',
    register: 'Low · Authoritative edge',
    description:
      'Punchy, focused delivery built for sharp analysis, investigative counterpoint, and fast-moving morning news digests.',
    bestFor: 'Analytical co-host, news desks, skeptical debate',
    sampleLine:
      'Here is the core trade-off nobody mentions in the launch deck: cheaper compute solves one bottleneck and exposes three more.',
    recommendedStyle: 'Dry, incisive analyst with brisk editorial precision',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    temperament: 'Light & airy',
    register: 'High-mid · Relaxed warmth',
    description:
      'Approachable, easy-listening timbre that glides through culture essays, travel dispatches, and gentle morning shows.',
    bestFor: 'Culture essays, morning hosts, friendly guides',
    sampleLine:
      'Open the corner bakery door at six in the morning and you can map the entire neighborhood by who arrives first.',
    recommendedStyle: 'Relaxed, friendly morning host with an easy smile',
  },
];

export const VOICE_STYLE_PRESETS: VoiceStylePreset[] = [
  {
    id: 'warm-host',
    label: 'Warm & articulate',
    prompt: 'Warm, articulate public-radio host with relaxed natural pacing',
    bestFor: 'both',
  },
  {
    id: 'enthusiastic',
    label: 'Enthusiastic & bright',
    prompt: 'Enthusiastic, bright dialogue host with lively conversational energy',
    bestFor: 'podcast',
  },
  {
    id: 'curious-cohost',
    label: 'Curious interviewer',
    prompt: 'Curious, engaged co-host asking sharp follow-up questions',
    bestFor: 'podcast',
  },
  {
    id: 'dry-analyst',
    label: 'Dry witty analyst',
    prompt: 'Composed, subtly witty analyst with crisp editorial timing',
    bestFor: 'both',
  },
  {
    id: 'calm-anchor',
    label: 'Calm late-night anchor',
    prompt: 'Calm, intimate late-night radio narrator with soft steady cadence',
    bestFor: 'narrator',
  },
  {
    id: 'crisp-news',
    label: 'Crisp news briefing',
    prompt: 'Clear, authoritative morning news anchor with brisk diction',
    bestFor: 'narrator',
  },
  {
    id: 'essayist',
    label: 'Thoughtful essayist',
    prompt: 'Reflective, measured magazine essayist bringing quiet emphasis to key lines',
    bestFor: 'narrator',
  },
  {
    id: 'custom',
    label: 'Custom voice direction',
    prompt: '',
    bestFor: 'both',
  },
];

export const VOCAL_CUES = [
  { token: '<breath>', label: 'Breath', note: 'Natural inhale pause before a thought' },
  { token: '<laugh>', label: 'Laugh', note: 'Brief, light chuckle mid-sentence' },
  { token: '<gasp>', label: 'Gasp', note: 'Quick surprised reaction beat' },
  { token: '|yeah|', label: 'Yeah', note: 'Soft co-host backchannel overlap' },
  { token: '|mhm|', label: 'Mhm', note: 'Subtle listening acknowledgement' },
];

export const LANGUAGE_OPTIONS = [
  { code: 'auto', label: 'Auto detect' },
  { code: 'fil', label: 'Filipino / Tagalog' },
  { code: 'taglish', label: 'Taglish' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Spanish (ES)' },
  { code: 'fr-FR', label: 'French (FR)' },
  { code: 'de-DE', label: 'German (DE)' },
  { code: 'ja-JP', label: 'Japanese (JP)' },
];

export const SCRIPT_TONE_OPTIONS: Array<{ id: ScriptTone; label: string; description: string }> = [
  { id: 'conversational', label: 'Conversational', description: 'Warm back-and-forth with natural curiosity' },
  { id: 'analytical', label: 'Analytical deep dive', description: 'Structured explanation with sharp context' },
  { id: 'newsbrief', label: 'Morning briefing', description: 'Tight, energetic summary for busy listeners' },
  { id: 'debate', label: 'Counterpoint debate', description: 'Respectful tension between two perspectives' },
];

export const SCRIPT_LENGTH_OPTIONS: Array<{ id: ScriptLength; label: string; turnsHint: string }> = [
  { id: 'short', label: 'Short (~1 min)', turnsHint: '4–6 turns' },
  { id: 'medium', label: 'Medium (~2 min)', turnsHint: '8–10 turns' },
  { id: 'full', label: 'Full (~4 min)', turnsHint: '14–16 turns' },
];

export const DEFAULT_HOSTS: HostConfig[] = [
  {
    role: 'A',
    name: 'Maya',
    voice: 'Kore',
    stylePresetId: 'warm-host',
    stylePrompt: 'Warm, articulate public-radio host with relaxed natural pacing',
    avatarUrl: HOST_MAYA_AVATAR_URL,
  },
  {
    role: 'B',
    name: 'Devon',
    voice: 'Puck',
    stylePresetId: 'curious-cohost',
    stylePrompt: 'Curious, engaged co-host asking sharp follow-up questions',
    avatarUrl: HOST_DEVON_AVATAR_URL,
  },
];

export const DEFAULT_NARRATOR: NarratorConfig = {
  voice: 'Charon',
  engine: 'lite',
  language: 'en-US',
  stylePresetId: 'essayist',
  stylePrompt:
    'Reflective, measured magazine essayist bringing quiet emphasis to key lines',
};

export const SAMPLE_TEMPLATES: SampleTemplate[] = [
  {
    id: 'city-design',
    label: 'City Design',
    title: 'Why Quiet Streets Move More People',
    category: 'Urbanism',
    narratorStylePresetId: 'essayist',
    articleText: `For seventy years, traffic engineers judged a city avenue by a single metric: how many cars could clear an intersection before the light turned red. In practice, wider lanes invited faster driving, louder sidewalks, and shorter stays at local storefronts.

When Paris, Barcelona, and Tokyo began reclaiming curbside asphalt for shaded benches, tram stops, and protected bike lanes, merchants expected foot traffic to collapse. Instead, retail receipts climbed along nearly every redesigned block. People walk more slowly when noise drops, and slower pedestrians actually notice the windows they pass.

The surprise is not merely aesthetic. A three-meter lane dedicated to high-frequency buses or trams can carry four to six times as many commuters per hour as the same strip of concrete filled with single-occupant sedans. Cities are not removing capacity; they are discovering what the street was capable of holding all along.`,
    turns: [
      {
        speaker: 'A',
        text: 'Welcome back. <breath> For decades, planners measured a good city street by one thing only: how fast cars could clear the next light.',
      },
      {
        speaker: 'B',
        text: 'Right, |yeah| and the wild part is that when Paris and Barcelona took lanes away for benches and trams, shopkeepers braced for the worst.',
      },
      {
        speaker: 'A',
        text: 'They did! And retail receipts actually went up. It turns out people simply slow down and look around when the sidewalk is quiet.',
      },
      {
        speaker: 'B',
        text: '<laugh> That makes total sense. Nobody casually browses a bakery window next to four lanes of horn-honking traffic.',
      },
      {
        speaker: 'A',
        text: 'Plus the math is hard to argue with. One dedicated tram lane moves up to six times more commuters an hour than private sedans in the same space.',
      },
      {
        speaker: 'B',
        text: '|mhm| So shrinking car lanes did not shrink the street at all—it just unlocked what that concrete could hold.',
      },
    ],
  },
  {
    id: 'tech-essay',
    label: 'Tech Essay',
    title: 'The Return of Small Software',
    category: 'Technology',
    narratorStylePresetId: 'warm-host',
    articleText: `After a decade of sprawling cloud suites trying to become every team's operating system, a quieter wave of software is winning users back. Small, single-purpose utilities open instantaneously, store files locally, and stop asking permission to rearrange your workflow every Tuesday.

The appeal comes down to cognitive friction. A modern knowledge worker switches windows hundreds of times a day, yet most tasks require only a crisp text editor, a fast search bar, and one reliable export button. When tools respect that boundary, users remember shortcuts instinctively instead of hunting through nested preference drawers.

Smaller teams also benefit from shorter maintenance cycles. Without fifteen overlapping modules to synchronize, a two-person studio can refine typography, keyboard response, and offline reliability until the software feels less like a rented dashboard and more like a well-balanced hand tool.`,
    turns: [
      {
        speaker: 'A',
        text: 'Have you noticed how refreshing it feels to open an app that only does one job? <breath> Small software is having a quiet comeback.',
      },
      {
        speaker: 'B',
        text: '|yeah| Especially after ten years of every note app trying to turn into a project tracker and a spreadsheet overnight.',
      },
      {
        speaker: 'A',
        text: 'Exactly. Most people just need a crisp editor, fast search, and an export button that works the first time.',
      },
      {
        speaker: 'B',
        text: 'And the secret is not nostalgia—it is focus. Two developers can polish keyboard response until an app feels like a hand tool.',
      },
    ],
  },
  {
    id: 'science-brief',
    label: 'Science Brief',
    title: 'How Deep-Sea Maps Catch Hidden Currents',
    category: 'Science',
    narratorStylePresetId: 'crisp-news',
    articleText: `Beneath the wind-driven surface of the Atlantic, slower ribbons of cold, dense water travel thousands of kilometers along underwater mountain ranges. For years, oceanographers could chart those deep currents only by dropping drifting floats or pulling instruments up on steel cables.

Now, autonomous gliders shaped like compact yellow torpedoes steer themselves vertically through the water column simply by adjusting their internal buoyancy. Every few hours, they tilt toward the surface to transmit temperature, salinity, and oxygen measurements before diving back down into darkness.

Those dense vertical profiles reveal narrow eddies that redistribute heat far more rapidly than legacy grid models predicted. Understanding where that heat settles helps coastal forecasters refine seasonal storm projections years in advance.`,
    turns: [
      {
        speaker: 'A',
        text: 'Here is today’s science brief. Far below the ocean surface, dense ribbons of cold water are winding around underwater mountain ranges.',
      },
      {
        speaker: 'B',
        text: 'And until recently, charting them meant dropping steel cables off a ship and hoping you sampled the right mile of ocean, |yeah|?',
      },
      {
        speaker: 'A',
        text: 'Pretty much. Now compact autonomous gliders just change their buoyancy to swim up and down, phoning home every few hours.',
      },
      {
        speaker: 'B',
        text: '<gasp> No propeller at all? That must let them stay out there for months collecting data on hidden eddies.',
      },
      {
        speaker: 'A',
        text: 'Months at a stretch—and those profiles are helping coastal forecasters sharpen storm models years ahead of time.',
      },
    ],
  },
];
