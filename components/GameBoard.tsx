
import React, { useState } from 'react';
import type { BoardSpace } from '../types';

interface GameBoardProps {
  board: BoardSpace[];
  boardTexture?: string;
  onUpdateBoard?: (newBoard: BoardSpace[]) => void;
}

const GameBoard: React.FC<GameBoardProps> = ({ board, boardTexture, onUpdateBoard }) => {
  const [isEditing, setIsEditing] = useState(false);

  const handleSpaceChange = (index: number, field: keyof BoardSpace, value: any) => {
    if (!onUpdateBoard) return;
    const updated = [...board];
    updated[index] = { ...updated[index], [field]: value };
    onUpdateBoard(updated);
  };

  return (
    <div
      className="p-4 sm:p-6 rounded-2xl relative overflow-hidden transition-all bg-stone-50 border border-stone-200/80"
      style={
        boardTexture
          ? boardTexture.startsWith('data:image/svg')
            ? {
                backgroundImage: `linear-gradient(rgba(251, 247, 240, 0.72), rgba(251, 247, 240, 0.72)), url("${boardTexture}")`,
                backgroundRepeat: 'repeat',
              }
            : {
                backgroundImage: `linear-gradient(rgba(251, 247, 240, 0.86), rgba(251, 247, 240, 0.86)), url("${boardTexture}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
          : {}
      }
    >
      <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-4 max-w-6xl mx-auto">
        <h3 className="text-2xl sm:text-3xl font-extrabold text-stone-800 font-title">Mapa da Aventura</h3>
        <button
          onClick={() => setIsEditing(!isEditing)}
          className={`px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all shadow-sm flex items-center gap-2 ${
            isEditing
              ? 'bg-amber-500 hover:bg-amber-600 text-white'
              : 'bg-teal-600 hover:bg-teal-700 text-white'
          }`}
        >
          {isEditing ? (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              Concluir Edição
            </>
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
              </svg>
              Editar Tabuleiro
            </>
          )}
        </button>
      </div>

      {isEditing ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
          {board.map((space, index) => (
            <div key={space.id} className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <span className="font-bold text-teal-700 text-xs">Casa #{space.id}</span>
                <select
                  value={space.type}
                  onChange={(e) => handleSpaceChange(index, 'type', e.target.value as BoardSpace['type'])}
                  className="bg-stone-50 border border-stone-300 text-xs font-semibold rounded-lg px-2.5 py-1 text-stone-800 focus:outline-none focus:border-teal-500"
                >
                  <option value="start">🚀 Início (start)</option>
                  <option value="finish">🏁 Chegada (finish)</option>
                  <option value="bonus">⭐ Bônus (bonus)</option>
                  <option value="penalty">⚠️ Revés (penalty)</option>
                  <option value="challenge">❓ Pergunta/Desafio (challenge)</option>
                  <option value="empty">👣 Caminho (empty)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Título da Casa</label>
                <input
                  type="text"
                  value={space.title}
                  onChange={(e) => handleSpaceChange(index, 'title', e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none focus:border-teal-500"
                  placeholder="Ex: Ponto de Partida"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Ação / Descrição</label>
                <textarea
                  value={space.description}
                  onChange={(e) => handleSpaceChange(index, 'description', e.target.value)}
                  rows={2}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-xs text-stone-700 focus:outline-none focus:border-teal-500 resize-none"
                  placeholder="Ex: Avance 2 casas se responder corretamente"
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 max-w-6xl mx-auto">
          {board.map((space, index) => {
            const isStart = space.type === 'start';
            const isFinish = space.type === 'finish';
            
            const isBonus = space.type === 'bonus';
            const isPenalty = space.type === 'penalty';
            const isChallenge = space.type === 'challenge';
            const isEmpty = space.type === 'empty';
            
            let borderColor = 'border-stone-200';
            let bgColor = 'bg-white';
            let icon = '👣';
            let typeLabel = '';
            let titleColor = 'text-stone-800';
            let descColor = 'text-stone-600';

            if (isStart) { 
                borderColor = 'border-teal-400'; bgColor = 'bg-teal-50/90'; icon = '🚀'; typeLabel = 'Início'; titleColor = 'text-teal-950'; descColor = 'text-teal-800';
            } else if (isFinish) { 
                borderColor = 'border-amber-400'; bgColor = 'bg-amber-50/90'; icon = '🏁'; typeLabel = 'Chegada'; titleColor = 'text-amber-950'; descColor = 'text-amber-800';
            } else if (isBonus) {
                borderColor = 'border-emerald-400'; bgColor = 'bg-emerald-50/90'; icon = '⭐'; typeLabel = 'Bônus'; titleColor = 'text-emerald-950'; descColor = 'text-emerald-800';
            } else if (isPenalty) {
                borderColor = 'border-rose-400'; bgColor = 'bg-rose-50/90'; icon = '⚠️'; typeLabel = 'Revés'; titleColor = 'text-rose-950'; descColor = 'text-rose-800';
            } else if (isChallenge) {
                borderColor = 'border-sky-400'; bgColor = 'bg-sky-50/90'; icon = '❓'; typeLabel = 'Pergunta'; titleColor = 'text-sky-950'; descColor = 'text-sky-800';
            } else if (isEmpty) {
                borderColor = 'border-stone-200'; bgColor = 'bg-white'; icon = '👣'; typeLabel = 'Caminho'; titleColor = 'text-stone-600'; descColor = 'text-stone-500';
            }

            return (
              <div key={space.id} className="relative group">
                  {/* Linha conectora (visual apenas) */}
                  {index < board.length - 1 && (
                      <div className="hidden lg:block absolute top-1/2 -right-6 w-6 h-1.5 bg-stone-300/60 rounded-full z-0"></div>
                  )}
                  
                  <div className={`
                      relative z-10 h-full flex flex-col items-center text-center justify-between min-h-[190px]
                      p-5 rounded-2xl border-2 ${borderColor} ${bgColor} shadow-xs
                      transform transition-all duration-200 hover:-translate-y-1 hover:shadow-md
                  `}>
                      {/* Cabeçalho: Número e Tipo */}
                      <div className="w-full flex justify-between items-start mb-2">
                           <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border border-stone-200 ${isEmpty ? 'bg-stone-100 text-stone-500' : 'bg-stone-800 text-white'}`}>
                              {space.id}
                          </div>
                          {(isBonus || isPenalty || isChallenge) && (
                              <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                                  isBonus ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                                  isPenalty ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                                  'bg-sky-100 text-sky-800 border border-sky-200'
                              }`}>
                                  {typeLabel}
                              </span>
                          )}
                      </div>

                      {/* Conteúdo Central */}
                      <div className="flex flex-col items-center">
                          <div className={`text-4xl mb-2 filter drop-shadow-xs ${isEmpty ? 'opacity-40 grayscale' : ''}`}>
                              {icon}
                          </div>
                          <h4 className={`font-bold text-base leading-tight mb-1 font-title ${titleColor}`}>{space.title}</h4>
                      </div>

                      {/* Rodapé: Descrição da Ação */}
                      <div className="w-full mt-2 pt-2 border-t border-stone-200/60">
                          <p className={`text-xs font-medium leading-relaxed ${descColor}`}>
                              {space.description}
                          </p>
                      </div>
                  </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GameBoard;
