import { decoys, shuffle, type ListenResult } from '../shared/listen';
import { khmerOf, type Phrase } from '../shared/phrases';

const ROUNDS = 3;
const OPTIONS = 6;

interface Choice {
  type: 'choice';
  instructions: string;
  criteria: Record<string, string>;
}

export interface Quiz {
  questions: Record<string, Choice>;
  /** question id -> option key -> phrase id */
  key: Record<string, Record<string, string>>;
}

/**
 * Asks the same thing three times, "which phrase did they say?", with different decoys in a different
 * order. Averaging removes the model's habit of favouring certain positions.
 */
export function buildQuiz(targets: Phrase[], all: Phrase[], random: () => number): Quiz {
  const quiz: Quiz = { questions: {}, key: {} };
  const pool = decoys(targets, all, (OPTIONS - targets.length) * ROUNDS, random);
  for (let q = 0; q < ROUNDS; q++) {
    const wrong = pool.slice(q * (OPTIONS - targets.length), (q + 1) * (OPTIONS - targets.length));
    const options = shuffle([...targets, ...wrong], random);
    const id = `q${q}`;
    quiz.questions[id] = { type: 'choice', instructions: 'Which Khmer phrase is spoken in the audio?', criteria: {} };
    quiz.key[id] = {};
    options.forEach((ph, i) => {
      quiz.questions[id].criteria[`o${i}`] = khmerOf(ph);
      quiz.key[id][`o${i}`] = ph.id;
    });
    quiz.questions[id].criteria.none = 'Something else, or not clear';
  }
  return quiz;
}

export type Answers = Record<string, { probabilities?: Record<string, number> } | undefined>;

export function readAnswers(quiz: Quiz, answers: Answers, targets: Phrase[]): ListenResult {
  const scores: Record<string, number> = Object.fromEntries(targets.map((t) => [t.id, 0]));
  let rival = { id: '', p: 0 };
  for (const [q, key] of Object.entries(quiz.key)) {
    const probs = answers[q]?.probabilities;
    if (!probs) throw new Error(`no probabilities for ${q}`);
    for (const [opt, phraseId] of Object.entries(key)) {
      const p = Number(probs[opt]) || 0;
      if (phraseId in scores) scores[phraseId] += p / ROUNDS;
      else if (p > rival.p) rival = { id: phraseId, p };
    }
  }
  const best = Math.max(...Object.values(scores));
  return { scores, soundedLike: rival.p >= 0.6 && rival.p > best * 2 ? rival.id : undefined };
}
