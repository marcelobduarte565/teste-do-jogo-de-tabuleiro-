
import React from 'react';
import type { BoardSpace } from '../types';

interface GameBoardProps {
  board: BoardSpace[];
}

const GameBoard: React.FC<GameBoardProps> = ({ board }) => {
  return (
    <div className="p-4 md:p-8">
      <h3 className="text-3xl font-bold mb-8 text-center text-teal-300 font-serif">Mapa da Aventura</h3>
      
      <div className="relative grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
        {board.map((space, index) => {
          const isStart = space.type === 'start';
          const isFinish = space.type === 'finish';
          
          const isBonus = space.type === 'bonus';
          const isPenalty = space.type === 'penalty';
          const isChallenge = space.type === 'challenge';
          const isEmpty = space.type === 'empty';
          
          let borderColor = 'border-gray-600';
          let bgColor = 'bg-gray-800';
          let icon = '👣'; // Pegadas padrão para caminho
          let typeLabel = '';

          if (isStart) { 
              borderColor = 'border-teal-400'; bgColor = 'bg-teal-900/20'; icon = '🚀'; typeLabel = 'Início';
          } else if (isFinish) { 
              borderColor = 'border-yellow-400'; bgColor = 'bg-yellow-900/20'; icon = '🏁'; typeLabel = 'Chegada';
          } else if (isBonus) {
              borderColor = 'border-green-500'; bgColor = 'bg-green-900/30'; icon = '⭐'; typeLabel = 'Bônus';
          } else if (isPenalty) {
              borderColor = 'border-red-500'; bgColor = 'bg-red-900/30'; icon = '⚠️'; typeLabel = 'Revés';
          } else if (isChallenge) {
              borderColor = 'border-blue-500'; bgColor = 'bg-blue-900/30'; icon = '❓'; typeLabel = 'Pergunta';
          } else if (isEmpty) {
              borderColor = 'border-gray-700'; bgColor = 'bg-gray-800/40'; icon = '👣'; typeLabel = 'Caminho';
          }

          return (
            <div key={space.id} className="relative group">
                {/* Linha conectora (visual apenas) */}
                {index < board.length - 1 && (
                    <div className="hidden lg:block absolute top-1/2 -right-8 w-8 h-2 bg-white/10 rounded-full z-0"></div>
                )}
                
                <div className={`
                    relative z-10 h-full flex flex-col items-center text-center justify-between min-h-[200px]
                    p-6 rounded-2xl border-4 ${borderColor} ${bgColor} shadow-xl
                    transform transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl
                `}>
                    {/* Cabeçalho: Número e Tipo */}
                    <div className="w-full flex justify-between items-start mb-2">
                         <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border border-white/10 ${isEmpty ? 'bg-gray-700 text-gray-400' : 'bg-black/40 text-white'}`}>
                            {space.id}
                        </div>
                        {(isBonus || isPenalty || isChallenge) && (
                            <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded ${
                                isBonus ? 'bg-green-600 text-green-100' :
                                isPenalty ? 'bg-red-600 text-red-100' :
                                'bg-blue-600 text-blue-100'
                            }`}>
                                {typeLabel}
                            </span>
                        )}
                    </div>

                    {/* Conteúdo Central */}
                    <div className="flex flex-col items-center">
                        <div className={`text-5xl mb-3 filter drop-shadow-lg ${isEmpty ? 'opacity-50 grayscale' : ''}`}>
                            {icon}
                        </div>
                        <h4 className={`font-bold text-lg leading-tight mb-1 ${isEmpty ? 'text-gray-400' : 'text-gray-100'}`}>{space.title}</h4>
                    </div>

                    {/* Rodapé: Descrição da Ação */}
                    <div className={`w-full mt-3 pt-3 border-t border-white/10`}>
                        <p className={`text-sm font-medium leading-snug ${
                             isBonus ? 'text-green-300' :
                             isPenalty ? 'text-red-300' :
                             isChallenge ? 'text-blue-300' :
                             isEmpty ? 'text-gray-500 italic' :
                             'text-gray-400'
                        }`}>
                            {space.description}
                        </p>
                    </div>
                </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default GameBoard;
