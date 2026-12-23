import { fill, fillEnglish, type Role, type Speaker } from './phrases';

/**
 * Role plays. The other person talks, you answer out loud with one of the lines you've practised.
 * Whichever line you say decides what they say back.
 */
export interface Reply {
  /** Phrase id from phrases.ts */
  say: string;
  /** Beat to jump to. Omit to end the scene. */
  to?: string;
  /** Only offered to a player who goes by this. */
  as?: Role;
}

export interface Beat {
  id: string;
  them?: { kh: string; say: string; en: string };
  /** What you're trying to do, in English. */
  cue: string;
  replies: Reply[];
}

export interface Scene {
  id: string;
  title: string;
  place: string;
  beats: Beat[];
  /** Their closing line, by the id of your final phrase. "*" is the default. */
  endings: Record<string, { kh: string; say: string; en: string }>;
}

export const SCENES: Scene[] = [
  {
    id: 'cafe',
    title: 'The café',
    place: 'Someone is sitting alone by the window. There is a free chair.',
    beats: [
      { id: 'sit', cue: 'Ask if the seat is free', replies: [{ say: 'sit-q', to: 'name' }] },
      {
        id: 'name',
        them: { kh: 'បាន អង្គុយចុះ', say: 'baan, ong-kuy choh', en: 'Sure, have a seat' },
        cue: 'Get their name, or find out who they came with',
        replies: [
          { say: 'name-q', to: 'meet' },
          { say: 'who-with', to: 'alone' },
        ],
      },
      {
        id: 'alone',
        them: { kh: '{you}មកម្នាក់ឯង', say: '{you} mok mneak aeng', en: 'I came by myself' },
        cue: "Good news. Now ask their name",
        replies: [{ say: 'name-q', to: 'meet' }],
      },
      {
        id: 'meet',
        them: { kh: '{you}ឈ្មោះសុខា', say: '{you} chhmuoh So-khaa', en: "I'm Sokha" },
        cue: "Say it's nice to meet them",
        replies: [{ say: 'nice-meet', to: 'khmer' }],
      },
      {
        id: 'khmer',
        them: { kh: '{me}និយាយខ្មែរពូកែណាស់', say: '{me} ni-yeay khmae pu-kae nah', en: 'You speak Khmer so well!' },
        cue: 'Be modest, or ask them to teach you',
        replies: [
          { say: 'speak-little', to: 'smile' },
          { say: 'teach-me', to: 'price' },
        ],
      },
      {
        id: 'price',
        them: { kh: 'បាន ប៉ុន្តែ{me}ត្រូវប៉ាវកាហ្វេ{you}', say: 'baan, pon-tae {me} trov paav kaa-fe {you}', en: 'Sure, but you have to buy me a coffee' },
        cue: "Tell them it's on you",
        replies: [{ say: 'my-treat', to: 'go' }],
      },
      {
        id: 'smile',
        them: { kh: 'អត់ទេ ពូកែមែន', say: 'ot te, pu-kae men', en: "No, really, you're good" },
        cue: 'They smiled. Compliment it',
        replies: [
          { say: 'smile', to: 'go' },
          { say: 'cute', to: 'go' },
        ],
      },
      {
        id: 'go',
        them: { kh: 'អរគុណ{me} {you}ត្រូវទៅហើយ', say: 'or-kun {me}, {you} trov tov haey', en: 'Thank you. I have to go now' },
        cue: "Don't let them leave without a way to reach them",
        replies: [
          { say: 'number', to: 'bye' },
          { say: 'telegram', to: 'bye' },
        ],
      },
      {
        id: 'bye',
        them: { kh: 'មាន នេះលេខ{you}', say: 'mien, nih lek {you}', en: "Yes, here's my number" },
        cue: 'Lock in tomorrow',
        replies: [{ say: 'see-tomorrow' }, { say: 'free-tomorrow' }],
      },
    ],
    endings: {
      'free-tomorrow': { kh: 'ទំនេរ ជួបគ្នាស្អែក', say: "tum-ne, chuob knea s'aek", en: "I'm free. See you tomorrow" },
      '*': { kh: 'ជួបគ្នាស្អែក{me}', say: "chuob knea s'aek {me}", en: 'See you tomorrow' },
    },
  },
  {
    id: 'riverside',
    title: 'Riverside date',
    place: "First date. You're outside the restaurant and your phone rings.",
    beats: [
      {
        id: 'here',
        them: { kh: '{you}មកដល់ហើយ សុំទោស ស្ទះផ្លូវ', say: '{you} mok dol haey, som-toh, steah phlov', en: "I'm here! Sorry, traffic" },
        cue: 'Let them off, or skip straight to a compliment',
        replies: [
          { say: 'its-fine', to: 'look' },
          { say: 'beautiful-today', to: 'eaten' },
        ],
      },
      {
        id: 'look',
        them: { kh: 'អរគុណ{me}', say: 'or-kun {me}', en: 'Thank you' },
        cue: 'They dressed up. Say something about it',
        replies: [
          { say: 'beautiful-today', to: 'eaten' },
          { say: 'so-beautiful', to: 'eaten' },
          // Calls them bong, so it only fits when the player is oun.
          { say: 'so-handsome', to: 'eaten', as: 'oun' },
        ],
      },
      {
        id: 'eaten',
        them: { kh: 'អរគុណ {me}ក៏{mylook}ដែរ', say: 'or-kun, {me} kor {mylooksay} dae', en: "Thanks, you're {mylook} too" },
        cue: "Ask if they've eaten",
        replies: [{ say: 'eaten-yet', to: 'hungry' }],
      },
      {
        id: 'hungry',
        them: { kh: 'នៅទេ {you}ឃ្លានណាស់', say: 'nov te, {you} khlien nah', en: "Not yet, I'm starving" },
        cue: 'Suggest eating, or let them choose the place',
        replies: [
          { say: 'eat-together', to: 'fun' },
          { say: 'go-where', to: 'fun' },
        ],
      },
      {
        id: 'fun',
        them: { kh: 'តោះ យប់នេះសប្បាយណាស់', say: 'toh! yup-nih sa-bai nah', en: "Let's go! Tonight is so fun" },
        cue: 'The bill arrives',
        replies: [
          { say: 'my-treat', to: 'sweet' },
          { say: 'bill', to: 'sweet' },
        ],
      },
      {
        id: 'sweet',
        them: { kh: '{me}ចិត្តល្អណាស់', say: "{me} chet l'or nah", en: "You're so kind" },
        cue: 'Tell them how they make you feel, or offer them a lift',
        replies: [
          { say: 'happy', to: 'door' },
          { say: 'take-home', to: 'door' },
        ],
      },
      {
        id: 'door',
        them: { kh: '{me}មាត់ផ្អែមណាស់', say: "{me} moat ph'aem nah", en: "You're such a sweet talker" },
        cue: "You're at their door. Your call",
        replies: [{ say: 'kiss-q' }, { say: 'want-hug' }, { say: 'night' }],
      },
    ],
    endings: {
      'kiss-q': { kh: 'បាន', say: 'baan', en: 'Yes' },
      'want-hug': { kh: 'មក ឱប{you}មក', say: 'mok, aop {you} mok', en: 'Come here then' },
      '*': { kh: 'រាត្រីសួស្តី{me}', say: 'rea-trey sues-dey {me}', en: 'Good night' },
    },
  },
  {
    id: 'late-call',
    title: 'Late-night call',
    place: "It's 11pm. They're calling you.",
    beats: [
      {
        id: 'what',
        them: { kh: 'អាឡូ{me} កំពុងធ្វើអី', say: 'aa-lo {me}, kom-pung thveu ey', en: 'Hello? What are you up to?' },
        cue: 'Only one good answer to this',
        replies: [
          { say: 'thinking', to: 'really' },
          { say: 'miss-you', to: 'really' },
        ],
      },
      {
        id: 'really',
        them: { kh: 'មែនទេ {me}ញ៉ែ{you}មែនទេ', say: 'men te? {me} nyae {you} men te?', en: 'Really? Are you flirting with me?' },
        cue: 'Own it, or chicken out',
        replies: [
          { say: 'like-you', to: 'soft' },
          { say: 'kidding', to: 'angry' },
        ],
      },
      {
        id: 'angry',
        them: { kh: '{you}ខឹងហើយ', say: '{you} khoeng haey', en: "Now I'm mad" },
        cue: 'Fix it, fast',
        replies: [
          { say: 'sorry', to: 'soft' },
          { say: 'dont-be-mad', to: 'soft' },
        ],
      },
      {
        id: 'soft',
        them: { kh: '{you}ក៏នឹក{me}ដែរ', say: '{you} kor neuk {me} dae', en: 'I miss you too' },
        cue: "See if they're free tomorrow",
        replies: [{ say: 'free-tomorrow', to: 'where' }],
      },
      {
        id: 'where',
        them: { kh: 'ទំនេរ ទៅណា', say: 'tum-ne! tov naa?', en: "I'm free! Where are we going?" },
        cue: 'Coffee or food',
        replies: [
          { say: 'coffee', to: 'sleepy' },
          { say: 'eat-together', to: 'sleepy' },
        ],
      },
      {
        id: 'sleepy',
        them: { kh: 'បាន {you}ងងុយគេងហើយ', say: 'baan. {you} ngo-nguy keng haey', en: "OK. I'm getting sleepy" },
        cue: 'Let them sleep',
        replies: [{ say: 'night' }, { say: 'dream' }],
      },
    ],
    endings: {
      '*': { kh: 'រាត្រីសួស្តី{me}', say: 'rea-trey sues-dey {me}', en: 'Good night' },
    },
  },
];

export const repliesFor = (beat: Beat, s: Speaker): Reply[] => beat.replies.filter((r) => !r.as || r.as === s.me);

export function line(l: { kh: string; say: string; en: string }, s: Speaker): { kh: string; say: string; en: string } {
  return {
    kh: fill(l.kh, s),
    say: fillEnglish(l.say.replaceAll('{mylooksay}', s.gender === 'm' ? 'song-haa' : "s'aat"), s),
    en: fillEnglish(l.en, s),
  };
}
