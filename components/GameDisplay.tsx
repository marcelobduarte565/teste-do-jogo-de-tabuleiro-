
import React, { useState } from 'react';
import type { GameData } from '../types';
import GameBoard from './GameBoard';
import GameCards from './GameCards';
import GameRules from './GameRules';
import VisualInspiration from './VisualInspiration';
import PdfCustomizer from './PdfCustomizer';
import BoardIcon from './BoardIcon';
import CardsIcon from './CardsIcon';
import RulesIcon from './RulesIcon';

// Ícone simples para a aba de arte
const ArtIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
    <path d="M12 21a9 9 0 0 0 9 -9a9 9 0 1 0 -18 0c0 1.488 .36 2.891 1 4.127l3.5 3.873l3.5 -3.873z"></path>
  </svg>
);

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
}

type ActiveTab = 'board' | 'cards' | 'rules' | 'aesthetic' | 'download';

const GameDisplay: React.FC<GameDisplayProps> = ({ gameData }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('board');

  const renderContent = () => {
    switch (activeTab) {
      case 'board':
        return <GameBoard board={gameData.board} />;
      case 'cards':
        return <GameCards cards={gameData.cards} />;
      case 'rules':
        return <GameRules rules={gameData.rules} />;
      case 'aesthetic':
        return <VisualInspiration aesthetic={gameData.aesthetic} />;
      case 'download':
        return <PdfCustomizer gameData={gameData} />;
      default:
        return null;
    }
  };

  const TabButton = ({ tabName, label, icon }: { tabName: ActiveTab; label: string; icon: React.ReactNode }) => (
    <button
      onClick={() => setActiveTab(tabName)}
      className={`flex items-center gap-2 px-3 py-2 md:px-4 md:py-2 text-xs md:text-sm font-medium rounded-md transition-all duration-200 ${
        activeTab === tabName
          ? 'bg-teal-600 text-white shadow-lg transform scale-105'
          : 'bg-gray-800 text-gray-300 hover:bg-gray-700 hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  return (
    <div className="mt-8">
      {/* Imagem de Capa Gerada (Se existir) */}
      {gameData.coverImage && (
        <div className="max-w-xs mx-auto mb-8 animate-fade-in">
           <div className="aspect-square rounded-xl overflow-hidden border-4 border-teal-500/30 shadow-2xl relative group">
              <img src={gameData.coverImage} alt="Capa do Jogo Gerada por IA" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-4">
                  <span className="text-white text-xs font-bold uppercase tracking-widest">Arte Gerada por IA</span>
              </div>
           </div>
        </div>
      )}

      {/* BNCC Banner */}
      {gameData.bncc && (
          <div className="max-w-4xl mx-auto mb-6 bg-blue-900/30 border border-blue-800 rounded-lg p-4 flex items-start gap-4 animate-fade-in">
              <div className="bg-blue-600 text-white text-xs font-bold px-2 py-1 rounded shadow uppercase tracking-wider shrink-0 mt-1">
                  BNCC: {gameData.bncc.code}
              </div>
              <div>
                  <h4 className="text-blue-200 font-semibold text-sm mb-1">Habilidade Trabalhada</h4>
                  <p className="text-gray-300 text-sm italic">{gameData.bncc.description}</p>
              </div>
          </div>
      )}

      <div className="flex flex-wrap justify-center gap-2 p-2 bg-gray-900 rounded-lg max-w-4xl mx-auto mb-8 sticky top-0 z-50 shadow-xl border-b border-gray-800">
        <TabButton tabName="board" label="Tabuleiro" icon={<BoardIcon />} />
        <TabButton tabName="cards" label="Cartas" icon={<CardsIcon />} />
        <TabButton tabName="rules" label="Regras" icon={<RulesIcon />} />
        {gameData.aesthetic && (
            <TabButton tabName="aesthetic" label="Inspiração" icon={<ArtIcon />} />
        )}
        <TabButton tabName="download" label="Customizar & Baixar" icon={<DownloadIcon />} />
      </div>
      <div className="p-1 md:p-4 bg-gray-800/30 rounded-xl border border-gray-700 min-h-[400px]">
        {renderContent()}
      </div>
    </div>
  );
};

export default GameDisplay;