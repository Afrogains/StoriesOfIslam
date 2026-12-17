import { ECONOMY, canUseLevelHint } from '../shared/progress';
import type { BubbleLevel } from '../shared/types';
import { canSpell, normalizeWord, seededRandom, shuffled } from '../shared/wordUtils';

export const BOARD_COLUMNS = 6;
/** Only the lowest REACH_DEPTH bubbles of each column can be tapped; popping lets the rest fall into reach. */
export const REACH_DEPTH = 3;

export type Bubble = { id: string; letter: string };

/** columns[c][0] is the bottom bubble of column c. */
export type Columns = Bubble[][];

export type BubbleEvent =
  | { type: 'pop'; word: string; points: number; relayered: boolean }
  | { type: 'reject'; word: string; reason: 'notTarget' | 'alreadyFound' | 'anagram' }
  | { type: 'hint'; word: string; revealedCount: number }
  | { type: 'noHint' }
  | { type: 'shuffle' }
  | { type: 'complete'; score: number };

export type BubbleState = {
  levelId: string;
  words: string[];
  clues: Record<string, string>;
  columns: Columns;
  selection: string[];
  found: string[];
  score: number;
  hintedWords: string[];
  /** Number of prefix letters progressively revealed for each hinted word. */
  hintProgress: Record<string, number>;
  /** Successful hint uses on this level (capped by ECONOMY.maxHintsPerLevel). */
  hintsUsed: number;
  hintBubbleId: string | null;
  lastEvent: BubbleEvent | null;
  eventId: number;
};

export const POINTS_PER_LETTER = 10;
export const NO_HINT_BONUS = 20;

export function scoreWord(word: string, hinted: boolean): number {
  return word.length * POINTS_PER_LETTER + (hinted ? 0 : NO_HINT_BONUS);
}

/**
 * Stacks the words in layers, each word spread over the columns with at most REACH_DEPTH
 * letters per column. Whatever words the player has already popped, the earliest
 * remaining word is then fully in reach, so the board can always be finished.
 */
export function layoutColumns(words: readonly string[], pool: Bubble[], random: () => number): Columns {
  const columns: Columns = Array.from({ length: BOARD_COLUMNS }, () => []);
  const byLetter = new Map<string, Bubble[]>();
  for (const bubble of pool) byLetter.set(bubble.letter, [...(byLetter.get(bubble.letter) ?? []), bubble]);

  for (const word of shuffled(words, random)) {
    const order = shuffled(
      Array.from({ length: BOARD_COLUMNS }, (_, index) => index),
      random,
    );
    const perColumn = new Array<number>(BOARD_COLUMNS).fill(0);
    let cursor = 0;
    for (const letter of shuffled([...word], random)) {
      while (perColumn[order[cursor % BOARD_COLUMNS]] >= REACH_DEPTH) cursor += 1;
      const column = order[cursor % BOARD_COLUMNS];
      const bubble = byLetter.get(letter)?.shift();
      if (!bubble) throw new Error(`Letter pool is missing "${letter}" for ${word}`);
      columns[column].push(bubble);
      perColumn[column] += 1;
      cursor += 1;
    }
  }
  return columns;
}

export function createBubbleState(level: BubbleLevel, seed: number | string = level.levelId): BubbleState {
  const words = level.targetWords.map((target) => normalizeWord(target.word));
  const pool = level.availableLetters.map((letter, index) => ({ id: `${level.levelId}-${index}`, letter }));
  return {
    levelId: level.levelId,
    words,
    clues: Object.fromEntries(level.targetWords.map((target) => [normalizeWord(target.word), target.clue])),
    columns: layoutColumns(words, pool, seededRandom(seed)),
    selection: [],
    found: [],
    score: 0,
    hintedWords: [],
    hintProgress: {},
    hintsUsed: 0,
    hintBubbleId: null,
    lastEvent: null,
    eventId: 0,
  };
}

export function findBubble(columns: Columns, id: string): { column: number; depth: number; bubble: Bubble } | null {
  for (let column = 0; column < columns.length; column += 1) {
    const depth = columns[column].findIndex((bubble) => bubble.id === id);
    if (depth >= 0) return { column, depth, bubble: columns[column][depth] };
  }
  return null;
}

export function isReachable(columns: Columns, id: string): boolean {
  const hit = findBubble(columns, id);
  return hit !== null && hit.depth < REACH_DEPTH;
}

export function reachableBubbles(columns: Columns): Bubble[] {
  return columns.flatMap((column) => column.slice(0, REACH_DEPTH));
}

export function stagedWord(state: BubbleState): string {
  return normalizeWord(state.selection.map((id) => findBubble(state.columns, id)?.bubble.letter ?? '').join(''));
}

export function remainingWords(state: BubbleState): string[] {
  return state.words.filter((word) => !state.found.includes(word));
}

export function isComplete(state: BubbleState): boolean {
  return state.found.length === state.words.length;
}

/** No remaining word can be spelled from the bubbles in reach — the player needs a shuffle. */
export function isStuck(state: BubbleState): boolean {
  if (isComplete(state)) return false;
  const letters = reachableBubbles(state.columns).map((bubble) => bubble.letter);
  return !remainingWords(state).some((word) => canSpell(word, letters));
}

function withEvent(state: BubbleState, event: BubbleEvent): BubbleState {
  return { ...state, lastEvent: event, eventId: state.eventId + 1 };
}

function pop(state: BubbleState, word: string): BubbleState {
  const popped = new Set(state.selection);
  const hinted = state.hintedWords.includes(word);
  const points = scoreWord(word, hinted);
  const next: BubbleState = {
    ...state,
    columns: state.columns.map((column) => column.filter((bubble) => !popped.has(bubble.id))),
    selection: [],
    found: [...state.found, word],
    score: state.score + points,
    hintBubbleId: null,
  };
  if (isComplete(next)) return withEvent(next, { type: 'complete', score: next.score });
  // Spelling a word with another word's bubbles can leave nothing in reach; re-layer
  // the remaining bubbles so the board is never a dead end.
  const settled = isStuck(next)
    ? { ...next, columns: layoutColumns(remainingWords(next), next.columns.flat(), seededRandom(`${next.levelId}:${next.eventId}`)) }
    : next;
  return withEvent(settled, { type: 'pop', word, points, relayered: settled !== next });
}

/**
 * Tapping a reachable bubble adds it to the staging bar; tapping the last staged bubble
 * removes it. A staged word that matches an unfound target pops immediately.
 */
export function tapBubble(state: BubbleState, id: string): BubbleState {
  if (isComplete(state)) return state;
  const last = state.selection[state.selection.length - 1];
  if (last === id) {
    const trimmed = { ...state, selection: state.selection.slice(0, -1) };
    const trimmedWord = stagedWord(trimmed);
    if (trimmedWord && remainingWords(trimmed).includes(trimmedWord)) return pop(trimmed, trimmedWord);
    return trimmed;
  }
  if (state.selection.includes(id) || !isReachable(state.columns, id)) return state;

  const next = { ...state, selection: [...state.selection, id] };
  const word = stagedWord(next);
  if (remainingWords(next).includes(word)) return pop(next, word);
  return next;
}

export function removeStagedAt(state: BubbleState, index: number): BubbleState {
  if (index < 0 || index >= state.selection.length) return state;
  const next = {
    ...state,
    selection: state.selection.filter((_, idx) => idx !== index),
  };
  const word = stagedWord(next);
  if (word && remainingWords(next).includes(word)) return pop(next, word);
  return next;
}

function sortedLetters(word: string): string {
  return [...normalizeWord(word)].sort().join('');
}

/**
 * Explicitly checks the staged word: pops it immediately if it matches an unfound target,
 * otherwise clears the staging bar and reports why it did not register.
 */
export function submitStaged(state: BubbleState): BubbleState {
  if (isComplete(state) || state.selection.length === 0) return state;
  const word = stagedWord(state);
  if (!word) return clearSelection(state);

  const remaining = remainingWords(state);
  if (remaining.includes(word)) return pop(state, word);

  if (state.found.includes(word)) {
    return withEvent({ ...state, selection: [] }, { type: 'reject', word, reason: 'alreadyFound' });
  }

  const signature = sortedLetters(word);
  const isAnagram = remaining.some((target) => target.length === word.length && sortedLetters(target) === signature);
  return withEvent(
    { ...state, selection: [] },
    { type: 'reject', word, reason: isAnagram ? 'anagram' : 'notTarget' },
  );
}

export function clearSelection(state: BubbleState): BubbleState {
  return state.selection.length ? { ...state, selection: [] } : state;
}

export function shuffleBoard(state: BubbleState, seed: number | string): BubbleState {
  const pool = state.columns.flat();
  const columns = layoutColumns(remainingWords(state), pool, seededRandom(seed));
  return withEvent({ ...state, columns, selection: [], hintBubbleId: null }, { type: 'shuffle' });
}

/**
 * Picks a remaining word that is spellable right now and highlights a bubble holding
 * its next unrevealed letter (starting with the first letter, progressing on repeat hints).
 */
export function hintFor(state: BubbleState): { word: string; bubbleId: string; revealedCount: number } | null {
  const reachable = reachableBubbles(state.columns);
  const letters = reachable.map((bubble) => bubble.letter);
  const candidates = remainingWords(state).filter((word) => canSpell(word, letters));
  if (!candidates.length) return null;

  const unhinted = candidates.find((candidate) => !state.hintedWords.includes(candidate));
  const word =
    unhinted ??
    [...candidates].sort((a, b) => (state.hintProgress[a] ?? 0) - (state.hintProgress[b] ?? 0))[0];
  if (!word) return null;

  const alreadyRevealed = state.hintProgress[word] ?? 0;
  const letterIndex = Math.min(alreadyRevealed, word.length - 1);
  const targetLetter = word[letterIndex];
  const bubble =
    reachable.find((candidate) => candidate.letter === targetLetter) ??
    reachable.find((candidate) => candidate.letter === word[0]);
  if (!bubble) return null;
  return { word, bubbleId: bubble.id, revealedCount: Math.min(word.length, alreadyRevealed + 1) };
}

export function applyHint(state: BubbleState): BubbleState {
  if (!canUseLevelHint(state.hintsUsed)) return withEvent(state, { type: 'noHint' });
  const hint = hintFor(state);
  if (!hint) return withEvent(state, { type: 'noHint' });
  return withEvent(
    {
      ...state,
      selection: [],
      hintBubbleId: hint.bubbleId,
      hintsUsed: state.hintsUsed + 1,
      hintedWords: state.hintedWords.includes(hint.word) ? state.hintedWords : [...state.hintedWords, hint.word],
      hintProgress: { ...state.hintProgress, [hint.word]: hint.revealedCount },
    },
    { type: 'hint', word: hint.word, revealedCount: hint.revealedCount },
  );
}

export function bubbleHintsLeft(state: BubbleState): number {
  return Math.max(0, ECONOMY.maxHintsPerLevel - state.hintsUsed);
}
