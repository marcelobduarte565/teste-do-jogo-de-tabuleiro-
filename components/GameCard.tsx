
import React, { useState } from 'react';
import type { GameCard as GameCardType } from '../types';

interface GameCardProps {
  card: GameCardType;
}

const getCardStyles = (type: string, title: string) => {
  const t = type.toLowerCase();

  // 1. Revés / Penalidade
  if (t.includes('revés') || t.includes('azar') || t.includes('perigo') || t.includes('penalidade')) {
      return {
          border: 'border-rose-300',
          bgGradient: 'bg-gradient-to-br from-rose-50 via-red-50 to-orange-50',
          icon: '⚠️',
          textColor: 'text-rose-950',
          badgeBg: 'bg-rose-100 text-rose-800 border border-rose-200'
      };
  }

  // 2. Sorte / Bônus
  if (t.includes('sorte') || t.includes('bônus') || t.includes('recompensa')) {
      return {
        border: 'border-amber-300',
        bgGradient: 'bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50',
        icon: '🍀',
        textColor: 'text-amber-950',
        badgeBg: 'bg-amber-100 text-amber-800 border border-amber-200'
      };
  }

  // 3. Desafio / Pergunta
  if (t.includes('desafio') || t.includes('pergunta') || t.includes('quiz')) {
      return {
          border: 'border-sky-300',
          bgGradient: 'bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-50',
          icon: '❓',
          textColor: 'text-sky-950',
          badgeBg: 'bg-sky-100 text-sky-800 border border-sky-200'
      };
  }

  // 4. Evento / Narrativa
  if (t.includes('evento') || t.includes('história') || t.includes('curiosidade')) {
      return {
          border: 'border-purple-300',
          bgGradient: 'bg-gradient-to-br from-purple-50 via-fuchsia-50 to-pink-50',
          icon: '📜',
          textColor: 'text-purple-950',
          badgeBg: 'bg-purple-100 text-purple-800 border border-purple-200'
      };
  }

  // Padrão (Genérico)
  return {
    border: 'border-teal-300',
    bgGradient: 'bg-gradient-to-br from-teal-50 via-emerald-50 to-stone-50',
    icon: '🃏',
    textColor: 'text-teal-950',
    badgeBg: 'bg-teal-100 text-teal-800 border border-teal-200'
  };
};

const GameCard: React.FC<GameCardProps> = ({ card }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const styles = getCardStyles(card.type, card.title);

  return (
    <div 
      className="group w-full h-[360px] perspective-1000 cursor-pointer"
      onClick={() => setIsFlipped(!isFlipped)}
    >
      <div 
        className={`relative w-full h-full preserve-3d transition-transform duration-700 ${isFlipped ? 'rotate-y-180' : ''}`}
      >
        {/* Card Front (Icon Mode) */}
        <div className={`absolute w-full h-full backface-hidden rounded-2xl shadow-md overflow-hidden border-2 ${styles.border} bg-white flex flex-col justify-between p-6 transition-all hover:shadow-lg`}>
            <div className="flex justify-between items-center">
              <span className={`text-xs uppercase font-extrabold tracking-wider px-2.5 py-1 rounded-full ${styles.badgeBg}`}>
                {card.type}
              </span>
              <span className="text-xs text-stone-400 font-bold">Toque p/ virar 🔄</span>
            </div>
            
            <div className="flex flex-col items-center justify-center my-auto py-4">
                <div className="text-6xl mb-4 filter drop-shadow-xs transform group-hover:scale-110 transition-transform duration-300">
                  {styles.icon}
                </div>
                <h4 className={`text-xl font-bold font-title text-center leading-snug ${styles.textColor}`}>
                  {card.title}
                </h4>
            </div>

            <div className="text-center pt-2 border-t border-stone-100 flex flex-col items-center gap-1">
                {card.revisar && (
                  <span className="text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md">
                    ⚠ revisar resposta
                  </span>
                )}
                <span className="text-[11px] text-stone-500 font-medium">Toque para ver a pergunta</span>
            </div>
        </div>

        {/* Card Back (Texto e Pergunta) */}
        <div className={`absolute w-full h-full backface-hidden rotate-y-180 rounded-2xl shadow-md overflow-hidden border-2 ${styles.border} ${styles.bgGradient} flex flex-col justify-between p-5`}>
           <div className="flex flex-col h-full">
               <div className="flex justify-between items-center border-b border-stone-200/80 pb-2 mb-2">
                   <h4 className={`text-base font-bold font-title ${styles.textColor} truncate pr-2`}>{card.title}</h4>
                   <span className="text-xl filter drop-shadow-xs">{styles.icon}</span>
               </div>
               
               <div className="flex-grow overflow-y-auto scrollbar-thin pr-1 my-1">
                   <p className="text-sm leading-relaxed text-stone-800 font-medium mb-3">
                       {card.description}
                   </p>
                   
                   {/* Opções se existirem */}
                   {card.options && card.options.length > 0 && (
                       <ul className="space-y-1.5 mt-2">
                           {card.options.map((opt, idx) => {
                               const labels = ['A', 'B', 'C', 'D'];
                               const cleanOpt = opt.replace(/^(?:\([A-Da-d0-9]\)|\[[A-Da-d0-9]\]|[A-Da-d0-9][\)\.\:\]]|[A-Da-d0-9]\s*-\s+)\s*/, '').trim();
                               return (
                                   <li key={idx} className="flex items-start text-xs text-stone-800 bg-white/80 p-2 rounded-lg border border-stone-200/60 shadow-2xs">
                                       <span className="font-extrabold text-teal-700 mr-2">{labels[idx] || '-'}.</span>
                                       <span>{cleanOpt}</span>
                                   </li>
                               )
                           })}
                       </ul>
                   )}
               </div>

               {/* Resposta */}
               {(() => {
                   const ans = typeof card.answer === 'string' ? card.answer.trim() : '';
                   if (ans) {
                       const cleanAns = ans.replace(/^(?:\([A-Da-d0-9]\)|\[[A-Da-d0-9]\]|[A-Da-d0-9][\)\.\:\]]|[A-Da-d0-9]\s*-\s+)\s*/, '').trim();
                       return (
                           <div className="mt-2 pt-2 border-t border-stone-200/80">
                               <p className="text-[10px] uppercase font-extrabold text-stone-500 mb-0.5">Resposta / Gabarito:</p>
                               <p className="text-xs font-bold text-stone-900 bg-white/90 p-2 rounded-lg border border-stone-200/80 shadow-2xs">
                                   {cleanAns}
                               </p>
                           </div>
                       );
                   }
                   if (card.revisar && card.options && card.options.length > 0) {
                       return (
                           <div className="mt-2 pt-2 border-t border-stone-200/80">
                               <p className="text-[11px] font-bold text-amber-800 bg-amber-100/90 border border-amber-300 px-2.5 py-1.5 rounded-lg text-center">
                                   ⚠ revisar resposta
                               </p>
                           </div>
                       );
                   }
                   return null;
               })()}

               <div className="mt-2 pt-1 flex justify-between items-center border-t border-stone-200/60 text-[10px] text-stone-500 font-semibold">
                   <span>{card.type}</span>
                   <span>Clique para virar 🔄</span>
               </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default GameCard;
