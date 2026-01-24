
import React, { useState, useCallback } from 'react';
import type { GameData } from './types';
import { generateGame, getAestheticSuggestions, generateCoverImage, generateBoardTexture } from './services/geminiService';
import Header from './components/Header';
import GameInput from './components/GameInput';
import GameDisplay from './components/GameDisplay';
import LoadingSpinner from './components/LoadingSpinner';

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
      
      setLoadingStep('Criando arte visual e texturas...');
      
      const aestheticsPromise = getAestheticSuggestions(userInput);
      const coverImagePromise = generateCoverImage(data.title, userInput);
      const boardTexturePromise = generateBoardTexture(userInput);

      const [aesthetics, coverImage, boardTexture] = await Promise.all([
          aestheticsPromise, 
          coverImagePromise,
          boardTexturePromise
      ]);

      if (aesthetics) {
          data.themeColors = aesthetics.colors;
          data.aesthetic = {
            suggestions: aesthetics.text,
            sources: aesthetics.sources
          };
      }

      if (coverImage) data.coverImage = coverImage;
      if (boardTexture) data.boardTexture = boardTexture;

      setGameData(data);
    } catch (e: any) {
      console.error(e);
      setError('Não foi possível gerar o jogo. Verifique se sua API_KEY está correta e tente novamente.');
    } finally {
      setIsLoading(false);
      setLoadingStep('');
    }
  }, [userInput]);

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans">
      <main className="container mx-auto px-4 py-8">
        <Header />
        
        <GameInput
          userInput={userInput}
          setUserInput={setUserInput}
          onGenerate={handleGenerateGame}
          isLoading={isLoading}
        />

        {isLoading && (
          <div className="flex flex-col items-center justify-center mt-12">
            <LoadingSpinner />
            <p className="mt-4 text-lg text-teal-400 animate-pulse">{loadingStep}</p>
          </div>
        )}

        {error && (
          <div className="mt-8 bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg text-center max-w-2xl mx-auto">
            <p className="font-bold">Atenção</p>
            <p className="text-sm">{error}</p>
          </div>
        )}

        {gameData && !isLoading && (
          <div className="mt-8 animate-fade-in">
            <h2 className="text-4xl font-bold text-center text-teal-400 drop-shadow-lg">{gameData.title}</h2>
            <p className="text-center text-lg mt-2 mb-6 text-gray-400 max-w-3xl mx-auto">{gameData.description}</p>
            <GameDisplay gameData={gameData} />
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
