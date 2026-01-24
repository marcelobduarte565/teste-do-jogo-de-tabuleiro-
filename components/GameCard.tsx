
import React, { useState } from 'react';
import type { GameCard as GameCardType } from '../types';

interface GameCardProps {
  card: GameCardType;
}

const getCardStyles = (type: string, title: string) => {
  const t = type.toLowerCase();
  const text = (type + ' ' + title).toLowerCase();

  // Estilos Específicos por Mecânica (Baseado no novo Prompt)

  // 1. Revés / Penalidade
  if (t.includes('revés') || t.includes('azar') || t.includes('perigo') || t.includes('penalidade')) {
      return {
          border: 'border-red-600',
          bgGradient: 'bg-gradient-to-br from-red-950 via-red-900 to-orange-950',
          icon: '⚠️',
          textColor: 'text-red-200',
          badgeBg: 'bg-red-600/30'
      };
  }

  // 2. Sorte / Bônus
  if (t.includes('sorte') || t.includes('bônus') || t.includes('recompensa')) {
      return {
        border: 'border-yellow-400',
        bgGradient: 'bg-gradient-to-br from-yellow-700 via-amber-800 to-yellow-950',
        icon: '🍀',
        textColor: 'text-yellow-100',
        badgeBg: 'bg-yellow-500/30'
      };
  }

  // 3. Desafio / Pergunta
  if (t.includes('desafio') || t.includes('pergunta') || t.includes('quiz')) {
      return {
          border: 'border-blue-500',
          bgGradient: 'bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-900',
          icon: '❓',
          textColor: 'text-blue-100',
          badgeBg: 'bg-blue-600/30'
      };
  }

  // 4. Evento / Narrativa
  if (t.includes('evento') || t.includes('história') || t.includes('curiosidade')) {
      return {
          border: 'border-purple-400',
          bgGradient: 'bg-gradient-to-br from-purple-900 via-fuchsia-900 to-slate-900',
          icon: '📜',
          textColor: 'text-purple-100',
          badgeBg: 'bg-purple-600/30'
      };
  }

  // Detecção por Palavras Chave (Fallback para temas específicos)
  if (text.includes('espada') || text.includes('ataque')) {
      return {
          border: 'border-orange-500',
          bgGradient: 'bg-gradient-to-br from-orange-900 to-red-950',
          icon: '⚔️',
          textColor: 'text-orange-100',
          badgeBg: 'bg-orange-600/40'
      };
  }
  if (text.includes('escudo') || text.includes('defesa')) {
      return {
          border: 'border-slate-400',
          bgGradient: 'bg-gradient-to-br from-slate-700 to-slate-900',
          icon: '🛡️',
          textColor: 'text-slate-200',
          badgeBg: 'bg-slate-500/40'
      };
  }
  if (text.includes('poção') || text.includes('cura')) {
      return {
          border: 'border-pink-500',
          bgGradient: 'bg-gradient-to-br from-pink-900 to-rose-950',
          icon: '🧪',
          textColor: 'text-pink-200',
          badgeBg: 'bg-pink-500/40'
      };
  }
  
  // Padrão (Genérico)
  return {
    border: 'border-teal-500',
    bgGradient: 'bg-gradient-to-br from-teal-900 to-emerald-950',
    icon: '🃏',
    textColor: 'text-teal-100',
    badgeBg: 'bg-teal-500/20'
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
        {/* Card Front (Icon Mode Only) */}
        <div className={`absolute w-full h-full backface-hidden rounded-xl shadow-2xl overflow-hidden border-[3px] ${styles.border} bg-gray-900`}>
            <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-20"></div>
            <div className="flex flex-col items-center justify-center h-full p-6 relative z-10">
                <div className={`text-6xl mb-6 filter drop-shadow-lg transform group-hover:scale-110 transition-transform duration-300`}>{styles.icon}</div>
                <h4 className={`text-xl font-serif font-bold text-center uppercase tracking-wider ${styles.textColor}`}>{card.title}</h4>
                <div className={`mt-6 px-4 py-1 rounded-full border ${styles.border} ${styles.badgeBg} backdrop-blur-sm`}>
                    <p className={`text-xs uppercase font-bold tracking-widest ${styles.textColor}`}>{card.type}</p>
                </div>
                <p className="mt-4 text-[10px] text-gray-500 uppercase">Toque para virar</p>
            </div>
        </div>

        {/* Card Back (Texto e Regras) */}
        <div className={`absolute w-full h-full backface-hidden rotate-y-180 rounded-xl shadow-xl overflow-hidden border-[3px] ${styles.border} ${styles.bgGradient}`}>
           <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/aged-paper.png')] opacity-20 mix-blend-overlay"></div>
           
           <div className="flex flex-col h-full p-5 relative z-10">
               <div className="flex justify-between items-center border-b border-white/10 pb-2 mb-2">
                   <h4 className={`text-base font-bold ${styles.textColor} truncate pr-2`}>{card.title}</h4>
                   <span className="text-xl filter drop-shadow-md">{styles.icon}</span>
               </div>
               
               <div className="flex-grow overflow-y-auto scrollbar-thin scrollbar-thumb-white/20 pr-1">
                   <p className="text-sm leading-relaxed text-gray-100 font-medium font-serif drop-shadow-md text-justify mb-2">
                       {card.description}
                   </p>
                   
                   {/* Renderiza as opções se existirem */}
                   {card.options && card.options.length > 0 && (
                       <ul className="space-y-1.5 mt-2">
                           {card.options.map((opt, idx) => {
                               const labels = ['a', 'b', 'c', 'd'];
                               return (
                                   <li key={idx} className="flex items-start text-xs text-gray-200 bg-black/20 p-1.5 rounded border border-white/5">
                                       <span className="font-bold text-yellow-400 mr-1.5 uppercase">{labels[idx] || '-'}.</span>
                                       <span>{opt}</span>
                                   </li>
                               )
                           })}
                       </ul>
                   )}
               </div>

               {/* Resposta (Se houver) */}
               {card.answer && (
                   <div className="mt-2 pt-2 border-t border-white/10">
                       <p className={`text-[10px] uppercase font-bold opacity-70 ${styles.textColor} mb-1`}>Resposta:</p>
                       <p className="text-xs font-bold text-white bg-black/20 p-2 rounded shadow-inner">
                           {card.answer}
                       </p>
                   </div>
               )}

               <div className={`mt-1 pt-1 flex justify-center ${!card.answer ? 'border-t border-white/10' : ''}`}>
                   <span className={`text-[9px] uppercase tracking-[0.3em] ${styles.textColor} opacity-50`}>
                       {card.type}
                   </span>
               </div>
           </div>
        </div>
      </div>
    </div>
  );
};

export default GameCard;
