import type { Attempt } from '../shared/listen';
import type { Phrase } from '../shared/phrases';

/**
 * Asks an audio model to compare the player with a recording of the same phrase.
 *
 * Plain transcription doesn't work here: the general speech models on Workers AI write gibberish for
 * Khmer. Comparing two recordings does work, with one catch: the model must not be told what the phrase
 * is. When the prompt names it, or the same call asks about single words, the model takes the text's
 * word for it and passes about half of all wrong phrases. So the verdict and the words are separate calls.
 */
export const MODEL = '@cf/cloudflare/clef-omni';

type Question = { type: 'noul'; instructions: string } | { type: 'score'; instructions: string; criteria: string[] };

export interface Exam {
  model: string;
  state: string;
  audio: string[];
  questions: Record<string, Question>;
}

export type Answers = Record<string, { noul?: number; score?: number } | undefined>;

const exam = (reference: string, player: string, questions: Exam['questions']): Exam => ({
  model: 'clef-omni',
  state: 'Two short recordings of different people speaking Khmer. The first is a teacher. The second is a student trying to repeat the same phrase.',
  audio: [reference, player],
  questions,
});

const verdictExam = (reference: string, player: string) =>
  exam(reference, player, {
    same: { type: 'noul', instructions: 'The student in the second recording says the same words as the teacher in the first recording.' },
    close: { type: 'score', instructions: 'How close is what the student says to what the teacher says?', criteria: ['Different words', 'Some words the same', 'The same words'] },
  });

const wordsExam = (target: Phrase, reference: string, player: string) =>
  exam(
    reference,
    player,
    Object.fromEntries(
      target.chunks.map((c, i) => [`w${i}`, { type: 'noul', instructions: `The word "${c.kh}" (sounds like: ${c.say}), which the teacher says, is also said by the student.` }]),
    ),
  );

function num(n: number | undefined, what: string): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`model gave no answer for ${what}`);
  return n;
}

export async function assess(ask: (e: Exam) => Promise<Answers>, target: Phrase, reference: string, player: string): Promise<Attempt> {
  const [verdict, words] = await Promise.all([
    ask(verdictExam(reference, player)),
    target.chunks.length > 1 ? ask(wordsExam(target, reference, player)) : undefined,
  ]);
  return {
    score: (num(verdict.same?.noul, 'same') + num(verdict.close?.score, 'close') / 2) / 2,
    words: words ? target.chunks.map((_, i) => num(words[`w${i}`]?.noul, `w${i}`)) : [],
  };
}
