import React, { useState } from 'react';
import type { GameCard as GameCardType } from '../types';
import GameCard from './GameCard';

interface CardEditorItemProps {
  card: GameCardType;
  index: number;
  onUpdate: (updatedCard: GameCardType) => void;
  onDelete: () => void;
}

const CardEditorItem: React.FC<CardEditorItemProps> = ({ card, index, onUpdate, onDelete }) => {
  const handleFieldChange = (field: keyof GameCardType, value: any) => {
    const nextCard = { ...card, [field]: value };
    if (field === 'answer' && typeof value === 'string' && card.options?.includes(value.trim())) {
      nextCard.revisar = false;
    }
    onUpdate(nextCard);
  };

  const handleOptionChange = (optIdx: number, val: string) => {
    const opts = card.options ? [...card.options] : [];
    opts[optIdx] = val;
    const nextCard: GameCardType = { ...card, options: opts };
    if (typeof card.answer === 'string' && opts.includes(card.answer.trim())) {
      nextCard.revisar = false;
    }
    onUpdate(nextCard);
  };

  const handleAddOption = () => {
    const opts = card.options ? [...card.options, ''] : [''];
    onUpdate({ ...card, options: opts });
  };

  const handleRemoveOption = (optIdx: number) => {
    const opts = card.options ? card.options.filter((_, i) => i !== optIdx) : [];
    onUpdate({ ...card, options: opts });
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs flex flex-col gap-4 relative">
      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-bold text-teal-700 text-sm">Carta #{index + 1}</span>
          {card.revisar && (
            <span className="text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md">
              ⚠ revisar resposta
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="text-xs font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1 rounded-lg transition-colors flex items-center gap-1"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          Excluir Carta
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Tipo da Carta</label>
          <input
            type="text"
            value={card.type}
            onChange={(e) => handleFieldChange('type', e.target.value)}
            className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none focus:border-teal-500"
            placeholder="Ex: Desafio, Sorte, Revés"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Título</label>
          <input
            type="text"
            value={card.title}
            onChange={(e) => handleFieldChange('title', e.target.value)}
            className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-800 focus:outline-none focus:border-teal-500"
            placeholder="Título da carta"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Descrição / Pergunta</label>
        <textarea
          value={card.description}
          onChange={(e) => handleFieldChange('description', e.target.value)}
          rows={3}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-xs text-stone-800 focus:outline-none focus:border-teal-500 resize-none"
          placeholder="Descreva o desafio, evento ou pergunta"
        />
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">Resposta Correta (Opcional)</label>
        <input
          type="text"
          value={card.answer || ''}
          onChange={(e) => handleFieldChange('answer', e.target.value)}
          className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-bold text-amber-900 focus:outline-none focus:border-teal-500"
          placeholder="Ex: 8 planetas"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-bold uppercase text-stone-500">Opções de Múltipla Escolha</label>
          <button
            type="button"
            onClick={handleAddOption}
            className="text-[11px] font-bold text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-lg transition-colors"
          >
            + Adicionar Opção
          </button>
        </div>

        {card.options && card.options.length > 0 ? (
          <div className="space-y-2">
            {card.options.map((opt, optIdx) => (
              <div key={optIdx} className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-amber-700 w-5 text-center">
                  {String.fromCharCode(97 + optIdx)})
                </span>
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => handleOptionChange(optIdx, e.target.value)}
                  className="flex-grow bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1 text-xs text-stone-800 focus:outline-none focus:border-teal-500"
                  placeholder={`Opção ${String.fromCharCode(97 + optIdx).toUpperCase()}`}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveOption(optIdx)}
                  className="text-stone-400 hover:text-rose-600 p-1"
                  title="Remover opção"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-stone-400 italic">Nenhuma opção adicionada.</p>
        )}
      </div>
    </div>
  );
};

interface GameCardsProps {
  cards: GameCardType[];
  onUpdateCards?: (newCards: GameCardType[]) => void;
}

const GameCards: React.FC<GameCardsProps> = ({ cards, onUpdateCards }) => {
  const [isEditing, setIsEditing] = useState(false);

  const handleUpdateCard = (index: number, updatedCard: GameCardType) => {
    if (!onUpdateCards) return;
    const newCards = [...cards];
    newCards[index] = updatedCard;
    onUpdateCards(newCards);
  };

  const handleDeleteCard = (index: number) => {
    if (!onUpdateCards) return;
    const newCards = cards.filter((_, i) => i !== index);
    onUpdateCards(newCards);
  };

  const handleAddBlankCard = () => {
    if (!onUpdateCards) return;
    const newCard: GameCardType = {
      type: 'Desafio',
      title: 'Nova Carta ' + (cards.length + 1),
      description: 'Digite o conteúdo ou pergunta da nova carta.',
      answer: '',
      options: ['Opção A', 'Opção B'],
    };
    onUpdateCards([...cards, newCard]);
  };

  return (
    <div className="p-2 sm:p-4">
      <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-4 max-w-6xl mx-auto">
        <h3 className="text-2xl sm:text-3xl font-extrabold text-stone-800 font-title">Cartas do Jogo</h3>
        <div className="flex items-center gap-3">
          {isEditing && (
            <button
              onClick={handleAddBlankCard}
              className="px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 transition-all shadow-2xs flex items-center gap-1.5"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Adicionar Carta
            </button>
          )}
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
                Editar Cartas
              </>
            )}
          </button>
        </div>
      </div>

      {isEditing ? (
        <div className="space-y-6 max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {cards.map((card, index) => (
              <CardEditorItem
                key={index}
                card={card}
                index={index}
                onUpdate={(updatedCard) => handleUpdateCard(index, updatedCard)}
                onDelete={() => handleDeleteCard(index)}
              />
            ))}
          </div>
          <div className="flex justify-center pt-4">
            <button
              onClick={handleAddBlankCard}
              className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow-md transition-transform active:scale-95 flex items-center gap-2 text-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              Adicionar Nova Carta em Branco
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {cards.map((card, index) => (
            <GameCard key={index} card={card} />
          ))}
        </div>
      )}
    </div>
  );
};

export default GameCards;
