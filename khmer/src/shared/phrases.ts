/**
 * Every phrase in the game.
 *
 * A phrase is a list of chunks, each "khmer|how it sounds|what it means". Chunks are what light up
 * green, yellow or red, so each one is a word (or two that are always said together).
 *
 * Khmer has no plain "I" and "you" between people who are close: you say bong (older) and
 * oun (younger). ME and YOU are swapped in from the player's settings, and YES becomes baat or chaa.
 */

export type Role = 'bong' | 'oun';
export type Gender = 'm' | 'f';
export interface Speaker {
  me: Role;
  gender: Gender;
}

export interface Chunk {
  kh: string;
  say: string;
  en: string;
}

export interface Phrase {
  id: string;
  en: string;
  chunks: Chunk[];
  /** One useful line: when to use it, or the sound people get wrong. */
  note?: string;
  /** Other spellings a recogniser may write for the same words. */
  alts?: string[];
  /** Key word rather than a full line. */
  word?: boolean;
}

export interface Deck {
  id: string;
  title: string;
  blurb: string;
  phrases: Phrase[];
}

interface RawPhrase extends Omit<Phrase, 'chunks'> {
  t: string[];
}

const w = (id: string, en: string, t: string, note?: string, alts?: string[]): RawPhrase => ({ id, en, t: [t], note, alts, word: true });
const p = (id: string, en: string, t: string[], note?: string, alts?: string[]): RawPhrase => ({ id, en, t, note, alts });

const RAW: (Omit<Deck, 'phrases'> & { phrases: RawPhrase[] })[] = [
  {
    id: 'compliments',
    title: 'Compliments',
    blurb: 'Eyes, smile, hair, and "so"',
    phrases: [
      w('saat', 'beautiful', "ស្អាត|s'aat|beautiful", 'A tiny catch in the throat after the s: s, stop, aat.'),
      w('nah', 'so / very', 'ណាស់|nah|very', 'It goes last. "S\'aat nah" is "so beautiful".', ['ណា', 'ណះ']),
      w('sanghaa', 'handsome', 'សង្ហា|song-haa|handsome'),
      w('nyonyum', 'to smile', 'ញញឹម|nyo-nyeum|smile', 'The first bit is short, closer to "nyaw" than "yo". Lean on "nyeum".'),
      w('pnaek', 'eyes', 'ភ្នែក|phnaek|eyes'),
      w('pukae', 'clever / good at it', 'ពូកែ|pu-kae|skilled'),
      p('so-beautiful', "You're so beautiful", ['YOU', "ស្អាត|s'aat|beautiful", 'ណាស់|nah|so']),
      // Always bong, whoever is speaking: it's said to a man, and the default way to address one is bong.
      p('so-handsome', "You're so handsome", ['បង|bong|you', 'សង្ហា|song-haa|handsome', 'ណាស់|nah|so'], 'You say this to a guy, so it\'s "bong". Use "oun" only if he\'s younger than you.'),
      p('beautiful-today', 'You look beautiful today', ['ថ្ងៃនេះ|thngai-nih|today', 'YOU', "ស្អាត|s'aat|beautiful", 'ណាស់|nah|so']),
      p('smile', 'Your smile is beautiful', ['ស្នាមញញឹម|snaam nyo-nyeum|smile', 'YOU', "ស្អាត|s'aat|beautiful", 'ណាស់|nah|so']),
      p('eyes', 'Your eyes are beautiful', ['ភ្នែក|phnaek|eyes', 'YOU', "ស្អាត|s'aat|beautiful", 'ណាស់|nah|so'], 'The owner comes after the thing: "eyes you".'),
      p('hair', 'I like your hair', ['ME', 'ចូលចិត្ត|chol-chet|like', 'សក់|sok|hair', 'YOU']),
      p('cute', "You're so cute", ['YOU', 'គួរឱ្យស្រឡាញ់|kuo aoy sro-lanh|cute (worth loving)', 'ណាស់|nah|so'], undefined, ['{you}គួរឲ្យស្រលាញ់ណាស់', '{you}គួរអោយស្រលាញ់ណាស់']),
      p('funny', "You're so funny", ['YOU', 'កំប្លែង|kom-plaeng|funny', 'ណាស់|nah|so']),
      p('clever', "You're so good at this", ['YOU', 'ពូកែ|pu-kae|skilled', 'ណាស់|nah|so']),
      p('smell-nice', 'You smell amazing', ['YOU', "ក្រអូប|kro-oup|fragrant", 'ណាស់|nah|so']),
    ],
  },
  {
    id: 'flirt',
    title: 'Make a move',
    blurb: 'Like, miss, love, and teasing',
    phrases: [
      w('nyae', 'to flirt', 'ញ៉ែ|nyae|flirt', 'Slang. Everyone knows it and it usually gets a laugh.', ['ញែ']),
      w('cholchet', 'to like', 'ចូលចិត្ត|chol-chet|like'),
      w('srolanh', 'to love', 'ស្រឡាញ់|sro-lanh|love', 'Ends on a soft "ny", like the middle of "canyon".', ['ស្រលាញ់']),
      w('neuk', 'to miss someone', 'នឹក|neuk|miss', 'Say "nook" with your lips spread wide, not rounded.'),
      w('songsaa', 'boyfriend / girlfriend', 'សង្សារ|song-saa|sweetheart'),
      w('behdoung', 'heart', 'បេះដូង|beh-doung|heart'),
      p('like-you', 'I like you', ['ME', 'ចូលចិត្ត|chol-chet|like', 'YOU']),
      p('miss-you', 'I miss you', ['ME', 'នឹក|neuk|miss', 'YOU']),
      p('thinking', "I'm thinking about you", ['ME', 'គិតដល់|kit dol|think of', 'YOU'], undefined, ['{me}គិតពី{you}']),
      p('love-you', 'I love you', ['ME', 'ស្រឡាញ់|sro-lanh|love', 'YOU'], 'Heavier than in English. Don\'t open with it.', ['{me}ស្រលាញ់{you}']),
      p('seeing-anyone', 'Are you seeing anyone yet?', ['YOU', 'មាន|mien|have', 'សង្សារ|song-saa|sweetheart', 'ហើយឬនៅ|haey reu nov|already or not yet'], 'Adding "yet" is normal. It is softer than a flat yes or no question.', ['{you}មានសង្សារឬនៅ', '{you}មានសង្សារហើយនៅ']),
      p('single', "I'm single", ['ME', 'នៅលីវ|nov liv|single']),
      p('flirting-q', 'Are you flirting with me?', ['YOU', 'ញ៉ែ|nyae|flirt', 'ME', 'មែនទេ|men te|right?'], 'Say it with a grin.'),
      p('dont-be-shy', "Don't be shy", ['កុំ|kom|don\'t', 'អៀន|ien|shy']),
      p('kidding', "I'm just kidding", ['ME', 'និយាយ|ni-yeay|talk', 'លេង|leng|play', 'ទេ|te|only'], undefined, ['{me}និយាយលេង']),
      p('happy', 'You make me happy', ['YOU', 'ធ្វើឱ្យ|thveu aoy|make', 'ME', 'សប្បាយចិត្ត|sa-bai chet|happy'], undefined, ['{you}ធ្វើឲ្យ{me}សប្បាយចិត្ត', '{you}ធ្វើអោយ{me}សប្បាយចិត្ត']),
      p('in-heart', "You're in my heart", ['YOU', 'នៅក្នុង|nov knong|in', 'បេះដូង|beh-doung|heart', 'ME'], 'Pure karaoke. That is the point.'),
    ],
  },
  {
    id: 'icebreakers',
    title: 'Break the ice',
    blurb: 'Say hi, get a name, sit down',
    phrases: [
      w('chmuoh', 'name', 'ឈ្មោះ|chhmuoh|name', 'One quick syllable. The "chh" has a puff of air.'),
      w('neak-naa', 'who', 'អ្នកណា|neak naa|who'),
      w('mok', 'to come', 'មក|mok|come'),
      w('ong-kuy', 'to sit', 'អង្គុយ|ong-kuy|sit'),
      w('skoal', 'to know someone', 'ស្គាល់|skoal|know (a person)'),
      p('hi', 'Hey you', ['សួស្តី|sues-dey|hello', 'YOU'], 'Adding bong or oun turns a flat hello into a warm one.', ['សួស្ដី{you}', 'សួរស្តី{you}']),
      p('name-q', "What's your name?", ['YOU', 'ឈ្មោះ|chhmuoh|name', 'អី|ey|what'], undefined, ['{you}ឈ្មោះអ្វី']),
      p('sit-q', 'Can I sit here?', ['ME', 'អង្គុយ|ong-kuy|sit', 'ទីនេះ|ti-nih|here', 'បានទេ|baan te|can I?'], 'Put "baan te" after anything to ask permission.', ['{me}អង្គុយនៅទីនេះបានទេ']),
      p('who-with', 'Who did you come with?', ['YOU', 'មក|mok|come', 'ជាមួយ|chea-muoy|with', 'អ្នកណា|neak naa|who'], 'The polite way to find out if they came alone.'),
      p('from-q', 'Where are you from?', ['YOU', 'មកពី|mok pi|come from', 'ណា|naa|where'], undefined, ['{you}មកពីណា', '{you}មកពីទីណា']),
      p('drink-q', 'What are you drinking?', ['YOU', 'ផឹក|phoek|drink', 'អី|ey|what'], undefined, ['{you}ផឹកអ្វី', '{you}ពិសាអី']),
      p('nice-meet', 'Nice to meet you', ['រីករាយ|rik-reay|glad', 'ដែលបាន|dael baan|to have', 'ស្គាល់|skoal|got to know', 'YOU']),
    ],
  },
  {
    id: 'ask-out',
    title: 'Ask them out',
    blurb: 'Free tonight, coffee, number',
    phrases: [
      w('tumne', 'free / not busy', 'ទំនេរ|tum-ne|free'),
      w('cheamuoy', 'with', 'ជាមួយ|chea-muoy|with'),
      w('chuob', 'to meet up', 'ជួប|chuob|meet'),
      w('saek', 'tomorrow', "ស្អែក|s'aek|tomorrow", undefined, ['ថ្ងៃស្អែក']),
      w('yupnih', 'tonight', 'យប់នេះ|yup-nih|tonight'),
      p('free-tonight', 'Are you free tonight?', ['យប់នេះ|yup-nih|tonight', 'YOU', 'ទំនេរ|tum-ne|free', 'ទេ|te|?'], '"Te" at the end turns any sentence into a yes or no question.'),
      p('free-tomorrow', 'Are you free tomorrow?', ["ស្អែក|s'aek|tomorrow", 'YOU', 'ទំនេរ|tum-ne|free', 'ទេ|te|?'], undefined, ['ថ្ងៃស្អែក{you}ទំនេរទេ']),
      p('coffee', 'Want to get coffee with me?', ['ទៅ|tov|go', 'ផឹក|phoek|drink', 'កាហ្វេ|kaa-fe|coffee', 'ជាមួយ|chea-muoy|with', 'ME', 'ទេ|te|?']),
      p('eat-together', "Let's go eat together", ['ទៅ|tov|go', 'ញ៉ាំបាយ|nyam bai|eat', 'ជាមួយគ្នា|chea-muoy knea|together'], undefined, ['ទៅញាំបាយជាមួយគ្នា']),
      p('dance', 'Do you want to dance?', ['YOU', 'ចង់|chong|want', 'រាំ|roam|dance', 'ទេ|te|?']),
      p('go-where', 'Where do you want to go?', ['YOU', 'ចង់|chong|want', 'ទៅណា|tov naa|go where']),
      p('number', 'Can I have your number?', ['ME', 'សុំ|som|ask for', 'លេខ|lek|number', 'ទូរស័ព្ទ|tuu-ro-sap|phone', 'YOU', 'បានទេ|baan te|can I?'], undefined, ['{me}សុំលេខទូរសព្ទ{you}បានទេ', '{me}សុំលេខ{you}បានទេ']),
      p('telegram', 'Do you have Telegram?', ['YOU', 'មាន|mien|have', 'តេឡេក្រាម|te-le-kraam|Telegram', 'ទេ|te|?'], undefined, ['{you}មានtelegramទេ', '{you}មានតេលេក្រាមទេ']),
      p('my-treat', "I'm paying", ['ME', 'ប៉ាវ|paav|treat', 'YOU'], 'Whoever invites usually pays, and older people pay for younger ones.', ['{me}ប៉ាវ']),
      p('take-home', "I'll take you home", ['ME', 'ជូន|chuun|take', 'YOU', 'ទៅផ្ទះ|tov phteah|home']),
      p('see-tomorrow', 'See you tomorrow', ['ជួបគ្នា|chuob knea|meet each other', "ស្អែក|s'aek|tomorrow"], undefined, ['ជួបគ្នាថ្ងៃស្អែក']),
    ],
  },
  {
    id: 'sweet',
    title: 'Sweet talk',
    blurb: 'Good morning, good night, hugs',
    phrases: [
      w('somlanh', 'darling', 'សម្លាញ់|som-lanh|darling'),
      w('aop', 'to hug', 'ឱប|aop|hug', undefined, ['ឳប', 'អោប']),
      w('thaeup', 'to kiss', 'ថើប|thaeup|kiss'),
      w('dai', 'hand', 'ដៃ|dai|hand'),
      p('morning', 'Good morning, darling', ['អរុណសួស្តី|a-run sues-dey|good morning', 'YOU', 'សម្លាញ់|som-lanh|darling'], undefined, ['អរុណសួស្ដី{you}សម្លាញ់']),
      p('eaten-yet', 'Have you eaten yet?', ['YOU', 'ញ៉ាំបាយ|nyam bai|eat', 'ហើយឬនៅ|haey reu nov|already or not yet'], 'This is how people here say "I care about you". Send it daily.', ['{you}ញ៉ាំបាយឬនៅ', '{you}ញ៉ាំបាយហើយនៅ', '{you}ញាំបាយហើយឬនៅ']),
      p('hold-hand', 'Hold my hand', ['កាន់|kan|hold', 'ដៃ|dai|hand', 'ME']),
      p('want-hug', 'I want to hug you', ['ME', 'ចង់|chong|want', 'ឱប|aop|hug', 'YOU'], undefined, ['{me}ចង់អោប{you}', '{me}ចង់ឳប{you}']),
      p('kiss-q', 'Can I kiss you?', ['ME', 'ថើប|thaeup|kiss', 'YOU', 'បានទេ|baan te|can I?'], 'Public kissing is a big deal in Cambodia. Pick the spot.'),
      p('take-care', 'Take care of yourself', ['ថែ|thae|look after', 'ខ្លួន|khluon|self', 'ផង|phong|please']),
      p('night', 'Good night', ['រាត្រីសួស្តី|rea-trey sues-dey|good night', 'YOU'], undefined, ['រាត្រីសួស្ដី{you}']),
      p('dream', 'Sweet dreams', ['យល់សប្តិ|yul sop|dream', "ល្អ|l'or|good"], undefined, ['យល់សប្ដិល្អ', 'សុបិនល្អ']),
    ],
  },
  {
    id: 'keep-going',
    title: 'Keep it going',
    blurb: "When you're lost or in trouble",
    phrases: [
      w('yeut', 'slow', 'យឺតៗ|yeut-yeut|slowly', undefined, ['យឺត', 'យឺតយឺត']),
      w('khoeng', 'angry', 'ខឹង|khoeng|angry'),
      w('yul', 'to understand', 'យល់|yul|understand'),
      w('men-te', 'really?', 'មែនទេ|men te|really?', 'The easiest way to keep someone talking.', ['មែនតើ', 'ពិតមែនទេ']),
      p('learning', "I'm learning Khmer", ['ME', 'កំពុង|kom-pung|(right now)', 'រៀន|rien|study', 'ខ្មែរ|khmae|Khmer'], undefined, ['{me}កំពុងរៀនភាសាខ្មែរ', '{me}រៀនខ្មែរ']),
      p('speak-little', 'I speak a little Khmer', ['ME', 'និយាយ|ni-yeay|speak', 'ខ្មែរ|khmae|Khmer', 'បាន|baan|can', 'បន្តិចបន្តួច|bon-tech bon-tuoch|a little'], undefined, ['{me}និយាយខ្មែរបានបន្តិច', '{me}និយាយភាសាខ្មែរបានបន្តិចបន្តួច']),
      p('teach-me', 'Can you teach me?', ['YOU', 'បង្រៀន|bong-rien|teach', 'ME', 'បានទេ|baan te|can you?'], 'Works as a language question and as a line.'),
      p('slowly', 'Can you speak slowly?', ['និយាយ|ni-yeay|speak', 'យឺតៗ|yeut-yeut|slowly', 'បានទេ|baan te|can you?'], undefined, ['និយាយយឺតបានទេ', 'និយាយយឺតយឺតបានទេ']),
      p('say-again', 'Say that again?', ['ថា|thaa|say', 'ម្តងទៀត|mdong tiet|once more', 'បានទេ|baan te|can you?'], undefined, ['ថាម្ដងទៀតបានទេ', 'និយាយម្តងទៀតបានទេ']),
      p('dont-get-it', "I don't understand", ['ME', 'អត់|ot|not', 'យល់|yul|understand', 'ទេ|te|(not)'], undefined, ['{me}មិនយល់ទេ', '{me}អត់យល់']),
      p('mad-q', 'Are you mad at me?', ['YOU', 'ខឹង|khoeng|angry', 'ME', 'មែនទេ|men te|right?']),
      p('dont-be-mad', "Don't be mad", ['កុំ|kom|don\'t', 'ខឹង|khoeng|angry']),
      p('sorry', "I'm sorry", ['ME', 'សុំទោស|som-toh|sorry']),
      p('its-fine', "It's fine, no worries", ['អត់|ot|not', 'អី|ey|anything', 'ទេ|te|(not)'], undefined, ['មិនអីទេ', 'អត់អីទេ']),
    ],
  },
  {
    id: 'night-out',
    title: 'Night out',
    blurb: 'Cheers, one more, the bill',
    phrases: [
      w('toh', "let's go!", 'តោះ|toh|let\'s go'),
      w('sabai', 'fun', 'សប្បាយ|sa-bai|fun'),
      w('srovoeng', 'drunk', 'ស្រវឹង|sro-voeng|drunk'),
      w('tukkok', 'ice', 'ទឹកកក|teuk kok|ice'),
      p('cheers', 'Cheers!', ['ជល់|chul|bump', 'មួយ|muoy|one'], 'You say it before nearly every sip.', ['ជល់កែវ', 'ជល់១', 'ជល់ 1']),
      p('beer', 'One beer', ['ប៊ីយ៉ែរ|bi-yae|beer', 'មួយ|muoy|one'], undefined, ['ប៊ីយែរមួយ', 'បៀរមួយ', 'ស្រាបៀរមួយ', 'ប៊ីយ៉ែរ1']),
      p('one-more', 'One more', ['មួយ|muoy|one', 'ទៀត|tiet|more'], undefined, ['1ទៀត']),
      p('so-fun', 'Tonight is so fun', ['យប់នេះ|yup-nih|tonight', 'សប្បាយ|sa-bai|fun', 'ណាស់|nah|so']),
      p('not-drunk', "I'm not drunk", ['ME', 'អត់|ot|not', 'ស្រវឹង|sro-voeng|drunk', 'ទេ|te|(not)'], 'Convincing in any language.', ['{me}មិនស្រវឹងទេ']),
      p('so-hot', "It's so hot", ['ក្តៅ|kdav|hot', 'ណាស់|nah|so'], 'About the weather, not a person.', ['ក្ដៅណាស់']),
      p('bill', 'The bill, please', ['គិតលុយ|kit luy|count the money'], undefined, ['គិតលុយបង', 'គិតលុយមក']),
    ],
  },
  {
    id: 'basics',
    title: 'Basics',
    blurb: 'The ones you know. Keep them sharp',
    phrases: [
      w('hello', 'hello', 'សួស្តី|sues-dey|hello', undefined, ['សួស្ដី', 'សួរស្តី']),
      w('hello-formal', 'hello (respectful)', 'ជម្រាបសួរ|chum-reap suo|hello', 'For parents, monks and bosses, with your palms together.', ['ជំរាបសួរ']),
      w('yes', 'yes', 'YES', 'Men say baat, women say chaa. You can change yours in settings.', ['ចា', 'បាត']),
      w('no', 'no', 'អត់ទេ|ot te|no'),
      w('thanks', 'thank you', 'អរគុណ|or-kun|thank you'),
      w('delicious', 'delicious', "ឆ្ងាញ់|chhngaanh|delicious"),
      p('how-are-you', 'How are you?', ['សុខសប្បាយ|sok sa-bai|well and happy', 'ទេ|te|?'], undefined, ['សុខសប្បាយជាទេ']),
      p('thanks-lots', 'Thank you so much', ['អរគុណ|or-kun|thank you', 'ច្រើន|chraen|a lot']),
      p('welcome', "You're welcome", ['មិន|min|not', 'អី|ey|anything', 'ទេ|te|(not)'], undefined, ['អត់អីទេ', 'មិនអ្វីទេ']),
      p('how-much', 'How much is it?', ['ថ្លៃ|thlai|price', 'ប៉ុន្មាន|pon-maan|how much'], undefined, ['ថ្លៃប៉ុន្មានដែរ', 'តម្លៃប៉ុន្មាន']),
      p('toilet', "Where's the toilet?", ['បន្ទប់ទឹក|bon-tup teuk|bathroom', 'នៅ|nov|at', 'ឯណា|ae naa|where'], undefined, ['បន្ទប់ទឹកនៅណា']),
      p('bye', 'Goodbye', ['លាសិនហើយ|lea sen haey|bye for now'], undefined, ['លាហើយ', 'លាសិន']),
    ],
  },
];

const OTHER: Record<Role, Role> = { bong: 'oun', oun: 'bong' };
const ROLE_KH: Record<Role, string> = { bong: 'បង', oun: 'អូន' };

export const DEFAULT_SPEAKER: Speaker = { me: 'bong', gender: 'm' };

function chunk(token: string, s: Speaker): Chunk {
  if (token === 'ME') return { kh: ROLE_KH[s.me], say: s.me, en: 'me' };
  if (token === 'YOU') return { kh: ROLE_KH[OTHER[s.me]], say: OTHER[s.me], en: 'you' };
  if (token === 'YES') return s.gender === 'm' ? { kh: 'បាទ', say: 'baat', en: 'yes' } : { kh: 'ចាស', say: 'chaa', en: 'yes' };
  const [kh, say, en] = token.split('|');
  return { kh, say, en };
}

/** Fills {me}, {you} and {mylook} in plain Khmer text. */
export function fill(text: string, s: Speaker): string {
  return text
    .replaceAll('{me}', ROLE_KH[s.me])
    .replaceAll('{you}', ROLE_KH[OTHER[s.me]])
    .replaceAll('{mylook}', s.gender === 'm' ? 'សង្ហា' : 'ស្អាត');
}

export function fillEnglish(text: string, s: Speaker): string {
  return text.replaceAll('{mylook}', s.gender === 'm' ? 'handsome' : 'beautiful').replaceAll('{me}', s.me).replaceAll('{you}', OTHER[s.me]);
}

export function decksFor(s: Speaker): Deck[] {
  return RAW.map((d) => ({
    ...d,
    phrases: d.phrases.map(({ t, alts, ...rest }) => ({
      ...rest,
      chunks: t.map((x) => chunk(x, s)),
      alts: alts?.map((a) => fill(a, s)),
    })),
  }));
}

export const khmerOf = (ph: Phrase): string => ph.chunks.map((c) => c.kh).join('');
export const soundOf = (ph: Phrase): string => ph.chunks.map((c) => c.say).join(' ');

export function phraseIndex(s: Speaker): Map<string, Phrase> {
  return new Map(decksFor(s).flatMap((d) => d.phrases.map((ph) => [ph.id, ph] as const)));
}
