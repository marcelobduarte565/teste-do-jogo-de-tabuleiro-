
import React from 'react';
import type { GameCard as GameCardType } from '../types';
import GameCard from './GameCard';

interface GameCardsProps {
  cards: GameCardType[];
}

const GameCards: React.FC<GameCardsProps> = ({ cards }) => {
  return (
    <div className="p-4">
      <h3 className="text-2xl font-bold mb-6 text-center text-teal-300">Cartas do Jogo</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {cards.map((card, index) => (
          <GameCard key={index} card={card} />
        ))}
      </div>
    </div>
  );
};

export default GameCards;
