import React, { useState, useCallback } from 'react';
import type { GameData } from './types';
import { generateGame } from './services/geminiService';
import Header from './components/Header';
import GameInput from './components/GameInput';
import GameDisplay from './components/GameDisplay';
import LoadingSpinner from './components/LoadingSpinner';

export const DEFAULT_TEXTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Cg fill='%230d9488' fill-opacity='0.08'%3E%3Ccircle cx='8' cy='8' r='2'/%3E%3Ccircle cx='32' cy='32' r='2'/%3E%3Cpath d='M24 0v48M0 24h48' stroke='%230d9488' stroke-opacity='0.05' stroke-width='1'/%3E%3C/g%3E%3C/svg%3E";

const DEFAULT_THEME_COLORS = ['#0D9488', '#F59E0B', '#F3F4F6'];

const App: React.FC = () => {
  const [userInput, setUserInput] = useState<string>('');
  const [gameData, setGameData] = useState<GameData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingStep, setLoadingStep] = useState<string>('');

  const handleGenerateGame = useCallback(async (spaces: number, cards: number, learningLevel: string) => {
    if (!userInput.trim()) {
      setError('Por favor, insira um tema para o seu jogo.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setGameData(null);

    try {
      setLoadingStep(`Gerando lógica pedagógica (${spaces} casas, ${cards} cartas)...`);
      const data = await generateGame(userInput, spaces, cards, learningLevel);

      if (!data.boardTexture) {
        data.boardTexture = DEFAULT_TEXTURE;
      }
      if (!Array.isArray(data.themeColors) || data.themeColors.length < 3) {
        data.themeColors = DEFAULT_THEME_COLORS;
      }

      setGameData(data);
    } catch (e: any) {
      const errorMsg = e?.message || 'Não foi possível gerar o jogo. Por favor, tente novamente em instantes.';
      setError(errorMsg);
    } finally {
      setIsLoading(false);
      setLoadingStep('');
    }
  }, [userInput]);

  return (
    <div className="min-h-screen bg-[#FBF7F0] text-stone-800 font-sans pb-16">
      <main className="container mx-auto px-4 py-6 sm:py-10 max-w-6xl">
        <Header />

        <GameInput
          userInput={userInput}
          setUserInput={setUserInput}
          onGenerate={handleGenerateGame}
          isLoading={isLoading}
        />

        {isLoading && (
          <div className="flex flex-col items-center justify-center mt-12 bg-white/80 p-8 rounded-2xl border border-stone-200 shadow-sm max-w-md mx-auto">
            <LoadingSpinner />
            <p className="mt-4 text-base font-bold text-teal-700 animate-pulse text-center">{loadingStep}</p>
          </div>
        )}

        {error && (
          <div className="mt-8 bg-red-50 border border-red-200 text-red-800 px-5 py-4 rounded-2xl text-center max-w-2xl mx-auto shadow-sm">
            <p className="font-bold text-base mb-1">Atenção</p>
            <p className="text-sm">{error}</p>
          </div>
        )}

        {gameData && !isLoading && (
          <div className="mt-10 animate-fade-in">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-center text-stone-800 font-title">{gameData.title}</h2>
            <p className="text-center text-base sm:text-lg mt-2 mb-8 text-stone-600 max-w-3xl mx-auto leading-relaxed">{gameData.description}</p>
            <GameDisplay gameData={gameData} onUpdateGameData={setGameData} />
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
