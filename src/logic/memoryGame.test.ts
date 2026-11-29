import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryGame, flipCard, hideMismatch, isMemoryComplete } from './memoryGame';

const pairOf = (s: ReturnType<typeof createMemoryGame>, id: number) =>
  s.cards.find((c) => c.id !== id && c.icon === s.cards[id].icon)!.id;

test('a new deck has every icon exactly twice, face down', () => {
  const game = createMemoryGame();
  assert.equal(game.cards.length, 8);
  for (const card of game.cards) {
    assert.equal(game.cards.filter((c) => c.icon === card.icon).length, 2);
    assert.equal(card.flipped, false);
  }
});

test('no third card can be turned while a mismatch is showing', () => {
  let game = createMemoryGame();
  const other = game.cards.find((c) => c.icon !== game.cards[0].icon)!.id;
  game = flipCard(flipCard(game, 0), other);
  const third = game.cards.find((c) => !c.flipped)!.id;
  assert.equal(flipCard(game, third), game);
  game = hideMismatch(game);
  assert.equal(game.cards.some((c) => c.flipped), false);
  assert.equal(game.moves, 1);
});

test('matching all pairs completes the game, and a new game starts clean', () => {
  let game = createMemoryGame();
  while (!isMemoryComplete(game)) {
    const first = game.cards.find((c) => !c.matched)!.id;
    game = flipCard(flipCard(game, first), pairOf(game, first));
  }
  assert.equal(game.moves, 4);
  assert.equal(isMemoryComplete(createMemoryGame()), false);
});

test('tapping the same card twice does nothing', () => {
  const once = flipCard(createMemoryGame(), 0);
  assert.equal(flipCard(once, 0), once);
});
