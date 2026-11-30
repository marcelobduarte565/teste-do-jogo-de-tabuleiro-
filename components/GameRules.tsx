import React from 'react';

interface GameRulesProps {
  rules: string;
}

const GameRules: React.FC<GameRulesProps> = ({ rules }) => {
  return (
    <div className="p-2 sm:p-6 max-w-4xl mx-auto">
      <h3 className="text-2xl sm:text-3xl font-extrabold mb-6 text-center text-stone-800 font-title">Regras do Jogo</h3>
      <div className="bg-white border border-stone-200 p-6 sm:p-8 rounded-2xl shadow-xs">
        <p className="whitespace-pre-line text-stone-700 text-base sm:text-lg leading-relaxed font-medium">
          {rules}
        </p>
      </div>
    </div>
  );
};

export default GameRules;