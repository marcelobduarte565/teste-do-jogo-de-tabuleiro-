
import React, { useState } from 'react';
import type { GameData, BoardSpace, GameCard as GameCardType } from '../types';
import GameBoard from './GameBoard';
import GameCards from './GameCards';
import GameRules from './GameRules';
import PdfCustomizer from './PdfCustomizer';
import BoardIcon from './BoardIcon';
import CardsIcon from './CardsIcon';
import RulesIcon from './RulesIcon';

// Ícone para Download/Config
const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2"></path>
        <path d="M7 11l5 5l5 -5"></path>
        <path d="M12 4l0 12"></path>
    </svg>
);

interface GameDisplayProps {
  gameData: GameData;
  onUpdateGameData?: (newData: GameData) => void;
}

type ActiveTab = 'board' | 'cards' | 'rules' | 'download';

const GameDisplay: React.FC<GameDisplayProps> = ({ gameData, onUpdateGameData }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('board');

  const handleUpdateBoard = (newBoard: BoardSpace[]) => {
    if (onUpdateGameData) {
      onUpdateGameData({
        ...gameData,
        board: newBoard,
      });
    }
  };

  const handleUpdateCards = (newCards: GameCardType[]) => {
    if (onUpdateGameData) {
      onUpdateGameData({
        ...gameData,
        cards: newCards,
      });
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'board':
        return <GameBoard board={gameData.board} boardTexture={gameData.boardTexture} onUpdateBoard={handleUpdateBoard} />;
      case 'cards':
        return <GameCards cards={gameData.cards} onUpdateCards={handleUpdateCards} />;
      case 'rules':
        return <GameRules rules={gameData.rules} />;
      case 'download':
        return <PdfCustomizer gameData={gameData} />;
      default:
        return null;
    }
  };

  const TabButton = ({ tabName, label, icon }: { tabName: ActiveTab; label: string; icon: React.ReactNode }) => (
    <button
      onClick={() => setActiveTab(tabName)}
      className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all duration-200 ${
        activeTab === tabName
          ? 'bg-teal-600 text-white shadow-sm scale-102'
          : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80 hover:text-stone-900'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  const primaryColor = gameData.themeColors?.[0] || '#0D9488';
  const secondaryColor = gameData.themeColors?.[1] || '#F59E0B';

  return (
    <div className="mt-8">
      {/* Bloco de Capa com Imagem (quando houver) ou Título sobre as Cores do Tema */}
      <div className="max-w-xl mx-auto mb-8 animate-fade-in">
        {gameData.coverImage ? (
          <div className="rounded-2xl overflow-hidden border-2 border-stone-200/80 shadow-md bg-white relative">
            <img
              src={gameData.coverImage}
              alt={`Capa do jogo ${gameData.title}`}
              className="w-full h-56 sm:h-64 object-cover"
            />
            {gameData.imageCredit && (
              <p className="px-3 py-1.5 text-[11px] leading-snug text-stone-500 bg-stone-50 border-t border-stone-200">
                Imagem: {gameData.imageCredit.title} · {gameData.imageCredit.author} ·{' '}
                {gameData.imageCredit.license} ·{' '}
                {/^https:\/\//.test(gameData.imageCredit.sourceUrl) ? (
                  <a
                    href={gameData.imageCredit.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-stone-700"
                  >
                    {gameData.imageCredit.source}
                  </a>
                ) : (
                  gameData.imageCredit.source
                )}
              </p>
            )}
            <div
              className="p-4 sm:p-5 text-center text-white"
              style={{
                background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
              }}
            >
              <h3 className="text-xl sm:text-2xl font-extrabold font-title tracking-tight drop-shadow-xs">
                {gameData.title}
              </h3>
              <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-white/90">
                {gameData.board.length} Casas • {gameData.cards.length} Cartas
              </p>
            </div>
          </div>
        ) : (
          <div
            className="rounded-2xl overflow-hidden border-2 border-stone-200/80 shadow-md p-6 sm:p-8 text-center text-white relative"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
            }}
          >
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs mb-3 text-3xl shadow-xs">
              🎲
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold font-title tracking-tight drop-shadow-xs">
              {gameData.title}
            </h3>
            <p className="mt-2 text-xs sm:text-sm font-semibold uppercase tracking-widest text-white/90">
              {gameData.board.length} Casas • {gameData.cards.length} Cartas
            </p>
          </div>
        )}
      </div>

      {/* BNCC Banner */}
      {gameData.bncc && (
          <div className="max-w-4xl mx-auto mb-6 bg-amber-50/90 border border-amber-200/90 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start gap-4 shadow-2xs animate-fade-in">
              <div className="shrink-0 flex flex-col items-start gap-1.5 mt-0.5">
                  <div className="bg-amber-500 text-white text-xs font-extrabold px-3 py-1 rounded-lg shadow-2xs uppercase tracking-wider">
                      BNCC: {gameData.bncc.code || 'Não identificado'}
                  </div>
              </div>
              <div className="flex-1">
                  <h4 className="text-amber-950 font-bold text-sm sm:text-base mb-0.5">Habilidade Pedagógica Trabalhada</h4>
                  {gameData.bncc.description && (
                      <p className="text-stone-700 text-sm italic font-medium">{gameData.bncc.description}</p>
                  )}
                  {gameData.bncc.verificar && (
                      <p className="mt-2 text-xs font-bold text-amber-900 bg-amber-100/90 border border-amber-300/80 rounded-lg px-2.5 py-1.5 inline-block">
                          ⚠ Confira esta habilidade no documento oficial da BNCC.
                      </p>
                  )}
              </div>
          </div>
      )}

      <div className="flex flex-wrap justify-center gap-2 p-2 bg-white rounded-2xl max-w-4xl mx-auto mb-6 sticky top-4 z-40 shadow-sm border border-stone-200/90">
        <TabButton tabName="board" label="Tabuleiro" icon={<BoardIcon />} />
        <TabButton tabName="cards" label="Cartas" icon={<CardsIcon />} />
        <TabButton tabName="rules" label="Regras" icon={<RulesIcon />} />
        <TabButton tabName="download" label="Customizar & Baixar" icon={<DownloadIcon />} />
      </div>
      <div className="p-3 sm:p-6 bg-white/80 rounded-2xl border border-stone-200/90 shadow-sm min-h-[400px]">
        {renderContent()}
      </div>
    </div>
  );
};

export default GameDisplay;
