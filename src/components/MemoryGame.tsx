import React, { useEffect, useState } from 'react';
import { createMemoryGame, flipCard, hideMismatch, isMemoryComplete } from '../logic/memoryGame';

export const MemoryGame: React.FC = () => {
  const [game, setGame] = useState(() => createMemoryGame());
  const complete = isMemoryComplete(game);

  useEffect(() => {
    if (game.picks.length < 2) return;
    const id = setTimeout(() => setGame(hideMismatch), 700);
    return () => clearTimeout(id);
  }, [game.picks]);

  return (
    <div>
      <div className="grid grid-cols-4 gap-2">
        {game.cards.map((c, index) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setGame((s) => flipCard(s, c.id))}
            aria-label={c.flipped ? `การ์ดใบที่ ${index + 1}: ${c.icon}` : `การ์ดใบที่ ${index + 1} คว่ำอยู่`}
            className={`flex h-14 items-center justify-center rounded-lg border text-2xl cursor-pointer ${
              c.matched
                ? 'border-emerald-400 bg-emerald-50'
                : c.flipped
                  ? 'border-stone-400 bg-white'
                  : 'border-stone-700 bg-stone-800 text-stone-200'
            }`}
          >
            {c.flipped ? c.icon : '✦'}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <p role="status" className="tabular-nums">
          {complete ? `จับคู่ครบแล้ว! ใช้ไป ${game.moves} ครั้ง` : `เปิดไปแล้ว ${game.moves} ครั้ง`}
        </p>
        <button
          type="button"
          onClick={() => setGame(createMemoryGame())}
          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold hover:bg-stone-100 cursor-pointer"
        >
          {complete ? 'เล่นอีกครั้ง' : 'สับไพ่เริ่มใหม่'}
        </button>
      </div>
    </div>
  );
};
