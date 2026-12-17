export type WordGameProgress = {
  completedLevels: string[];
  bestScores: Record<string, number>;
  totalScore: number;
  /** Bonus words collected across all levels (Wordscapes chest). */
  bonusWords: string[];
};

export const EMPTY_PROGRESS: WordGameProgress = { completedLevels: [], bestScores: {}, totalScore: 0, bonusWords: [] };

export type Wallet = { coins: number };

export const ECONOMY = {
  startingCoins: 6,
  hintCost: 2,
  /** Free hint uses allowed on each level before the button locks. */
  maxHintsPerLevel: 3,
  bonusWordReward: 1,
  levelCompleteReward: 2,
} as const;

export function hintsRemaining(hintsUsed: number): number {
  return Math.max(0, ECONOMY.maxHintsPerLevel - hintsUsed);
}

export function canUseLevelHint(hintsUsed: number): boolean {
  return hintsUsed < ECONOMY.maxHintsPerLevel;
}

export function recordLevelComplete(progress: WordGameProgress, levelId: string, score: number): WordGameProgress {
  const previous = progress.bestScores[levelId] ?? 0;
  return {
    ...progress,
    completedLevels: progress.completedLevels.includes(levelId)
      ? progress.completedLevels
      : [...progress.completedLevels, levelId],
    bestScores: { ...progress.bestScores, [levelId]: Math.max(previous, score) },
    totalScore: progress.totalScore + Math.max(0, score - previous),
  };
}

export function addBonusWord(progress: WordGameProgress, word: string): WordGameProgress {
  if (progress.bonusWords.includes(word)) return progress;
  return { ...progress, bonusWords: [...progress.bonusWords, word] };
}

/** Every prophet level is open from the start so players can jump to any story. */
export function isLevelUnlocked(_levelIds: readonly string[], _index: number, _progress: WordGameProgress): boolean {
  return true;
}

export function firstOpenLevelIndex(levelIds: readonly string[], progress: WordGameProgress): number {
  const index = levelIds.findIndex((id) => !progress.completedLevels.includes(id));
  return index < 0 ? levelIds.length - 1 : index;
}
