import React from 'react';

interface GameRulesProps {
  rules: string;
}

const GameRules: React.FC<GameRulesProps> = ({ rules }) => {
  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h3 className="text-3xl font-bold mb-6 text-center text-teal-300">Regras do Jogo</h3>
      <div className="bg-gray-900 p-6 rounded-lg">
        <p className="whitespace-pre-line text-base leading-relaxed text-gray-300">
          {rules}
        </p>
      </div>
    </div>
  );
};

export default GameRules;