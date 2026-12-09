import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { canUseLevelHint, hintsRemaining } from '../shared/progress';
import type { BubbleLevel } from '../shared/types';
import type { useGameFeedback } from '../shared/useGameFeedback';
import {
  applyHint,
  clearSelection,
  createBubbleState,
  hintFor,
  isComplete,
  isStuck,
  reachableBubbles,
  remainingWords,
  removeStagedAt,
  shuffleBoard,
  stagedWord,
  submitStaged,
  tapBubble,
  type BubbleState,
} from './bubbleEngine';

type Action =
  | { type: 'reset'; level: BubbleLevel; seed: string }
  | { type: 'tap'; id: string }
  | { type: 'removeAt'; index: number }
  | { type: 'submit' }
  | { type: 'clear' }
  | { type: 'shuffle'; seed: string }
  | { type: 'hint' };

function reducer(state: BubbleState, action: Action): BubbleState {
  switch (action.type) {
    case 'reset':
      return createBubbleState(action.level, action.seed);
    case 'tap':
      return tapBubble(state, action.id);
    case 'removeAt':
      return removeStagedAt(state, action.index);
    case 'submit':
      return submitStaged(state);
    case 'clear':
      return clearSelection(state);
    case 'shuffle':
      return shuffleBoard(state, action.seed);
    case 'hint':
      return applyHint(state);
  }
}

export function useBubbleGame(
  level: BubbleLevel,
  deps: {
    feedback: ReturnType<typeof useGameFeedback>;
    onComplete: (score: number) => void;
  },
) {
  const { feedback, onComplete } = deps;
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const [state, dispatch] = useReducer(reducer, level, (initial) =>
    createBubbleState(initial, `${initial.levelId}-${Date.now()}`),
  );

  useEffect(() => {
    if (state.levelId !== level.levelId) {
      dispatch({ type: 'reset', level, seed: `${level.levelId}-${Date.now()}` });
    }
  }, [level, state.levelId]);

  useEffect(() => {
    const event = state.lastEvent;
    if (!event) return;
    if (event.type === 'pop') feedback.success();
    if (event.type === 'reject' || event.type === 'noHint') feedback.error();
    if (event.type === 'complete') {
      feedback.levelComplete();
      onCompleteRef.current(event.score);
    }
    // Reacts once per engine event; eventId is the change signal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.eventId]);

  const tap = useCallback(
    (id: string) => {
      feedback.tap();
      dispatch({ type: 'tap', id });
    },
    [feedback],
  );

  const removeAt = useCallback(
    (index: number) => {
      feedback.tap();
      dispatch({ type: 'removeAt', index });
    },
    [feedback],
  );

  const submit = useCallback(() => {
    dispatch({ type: 'submit' });
  }, []);

  const clear = useCallback(() => dispatch({ type: 'clear' }), []);
  const shuffle = useCallback(() => {
    feedback.select();
    dispatch({ type: 'shuffle', seed: `${Date.now()}` });
  }, [feedback]);

  const hint = useCallback(() => {
    if (!canUseLevelHint(state.hintsUsed) || !hintFor(state)) {
      dispatch({ type: 'hint' });
      return false;
    }
    dispatch({ type: 'hint' });
    return true;
  }, [state]);

  const restart = useCallback(
    () => dispatch({ type: 'reset', level, seed: `${level.levelId}-${Date.now()}` }),
    [level],
  );

  const derived = useMemo(
    () => ({
      staged: stagedWord(state),
      reachable: new Set(reachableBubbles(state.columns).map((bubble) => bubble.id)),
      remaining: remainingWords(state),
      complete: isComplete(state),
      stuck: isStuck(state),
      hintWord: state.lastEvent?.type === 'hint' && state.hintBubbleId ? state.lastEvent.word : null,
      hintsLeft: hintsRemaining(state.hintsUsed),
      canHint: canUseLevelHint(state.hintsUsed) && hintFor(state) !== null,
    }),
    [state],
  );

  return { state, ...derived, tap, removeAt, submit, clear, shuffle, hint, restart };
}
