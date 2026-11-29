export const MEMORY_ICONS = ['🐋', '🌸', '🏛️', '🏮'];

export interface MemoryCard {
  id: number;
  icon: string;
  flipped: boolean;
  matched: boolean;
}

export interface MemoryState {
  cards: MemoryCard[];
  /** Cards turned over in the current attempt. Two entries means a mismatch is still showing. */
  picks: number[];
  moves: number;
}

export function createMemoryGame(random: () => number = Math.random, icons: string[] = MEMORY_ICONS): MemoryState {
  const deck = [...icons, ...icons];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return { cards: deck.map((icon, id) => ({ id, icon, flipped: false, matched: false })), picks: [], moves: 0 };
}

export function flipCard(state: MemoryState, id: number): MemoryState {
  const card = state.cards[id];
  if (!card || card.flipped || card.matched || state.picks.length >= 2) return state;
  const cards = state.cards.map((c) => (c.id === id ? { ...c, flipped: true } : c));
  if (state.picks.length === 0) return { ...state, cards, picks: [id] };

  const first = state.picks[0];
  const moves = state.moves + 1;
  if (cards[first].icon === card.icon) {
    return { cards: cards.map((c) => (c.id === id || c.id === first ? { ...c, matched: true } : c)), picks: [], moves };
  }
  return { cards, picks: [first, id], moves };
}

/** Turns a mismatched pair face down again. */
export function hideMismatch(state: MemoryState): MemoryState {
  if (state.picks.length < 2) return state;
  return {
    ...state,
    cards: state.cards.map((c) => (state.picks.includes(c.id) ? { ...c, flipped: false } : c)),
    picks: [],
  };
}

export function isMemoryComplete(state: MemoryState): boolean {
  return state.cards.every((c) => c.matched);
}
