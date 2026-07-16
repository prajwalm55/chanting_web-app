/**
 * Port of Android ChantNormalizer — used for speech matching on web.
 * Prefer under-counting over noisy over-counting, but count EACH repetition
 * when the devotee chants continuously (e.g. "rama rama rama" → 3).
 */

export function normalizeChantText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function phraseList(expectedPhrases: string[]): string[] {
  const unique = new Set<string>();
  for (const phrase of expectedPhrases) {
    const n = normalizeChantText(phrase);
    if (n) unique.add(n);
  }
  // Longest phrases first so "hare rama" wins over "rama"
  return [...unique].sort(
    (a, b) => b.split(/\s+/).length - a.split(/\s+/).length || b.length - a.length
  );
}

export function chantMatches(heard: string, expectedPhrases: string[]): boolean {
  return countChantOccurrences(heard, expectedPhrases) > 0;
}

/**
 * Count non-overlapping chant repetitions in a transcript.
 * "rama rama rama" with phrase "rama" → 3
 * "hare rama hare rama" with "hare rama" → 2
 */
export function countChantOccurrences(heard: string, expectedPhrases: string[]): number {
  let remaining = normalizeChantText(heard);
  if (!remaining) return 0;

  const phrases = phraseList(expectedPhrases);
  if (!phrases.length) return 0;

  let count = 0;

  while (remaining.length > 0) {
    let matched = false;

    for (const phrase of phrases) {
      if (remaining === phrase) {
        count += 1;
        remaining = '';
        matched = true;
        break;
      }
      if (remaining.startsWith(`${phrase} `)) {
        count += 1;
        remaining = remaining.slice(phrase.length).trimStart();
        matched = true;
        break;
      }
    }

    if (!matched) {
      // Skip one token (noise / filler) and keep scanning
      const space = remaining.indexOf(' ');
      if (space === -1) break;
      remaining = remaining.slice(space + 1).trimStart();
    }
  }

  return count;
}

/**
 * Incremental matcher for streaming interim transcripts.
 * Feeds new words and returns how many NEW chant matches were completed.
 */
export function createStreamingChantCounter(expectedPhrases: string[]) {
  const phrases = phraseList(expectedPhrases);
  let buffer = '';

  return {
    reset() {
      buffer = '';
    },
    /** Push newly heard text (full interim or final chunk). Returns new match count. */
    push(chunk: string): number {
      const next = normalizeChantText(chunk);
      if (!next) return 0;

      // Append only the new suffix if the engine repeats prior words
      if (next.startsWith(buffer) && next.length >= buffer.length) {
        buffer = next;
      } else if (buffer.startsWith(next)) {
        // Shorter interim revision — ignore
        return 0;
      } else {
        buffer = `${buffer} ${next}`.replace(/\s+/g, ' ').trim();
      }

      let gained = 0;
      let working = buffer;

      // Consume completed phrases from the front of the buffer
      // Keep a trailing incomplete phrase in the buffer for the next chunk
      // Strategy: repeatedly match from the start; on failure, drop one word from start
      // but stop when remaining words could still be a prefix of a phrase
      let safety = 0;
      while (working.length && safety < 200) {
        safety += 1;
        let hit: string | null = null;
        for (const phrase of phrases) {
          if (working === phrase || working.startsWith(`${phrase} `)) {
            hit = phrase;
            break;
          }
        }
        if (hit) {
          gained += 1;
          working = working.slice(hit.length).trimStart();
          continue;
        }

        // If remaining is a prefix of any phrase, keep it for next push
        if (phrases.some((p) => p.startsWith(working) || working.split(' ').every((w, i) => p.split(' ')[i] === w))) {
          break;
        }

        const space = working.indexOf(' ');
        if (space === -1) {
          // Single leftover word that isn't a full phrase — keep if prefix, else drop
          if (phrases.some((p) => p.startsWith(working))) break;
          working = '';
          break;
        }
        working = working.slice(space + 1).trimStart();
      }

      buffer = working;
      return gained;
    },
  };
}
