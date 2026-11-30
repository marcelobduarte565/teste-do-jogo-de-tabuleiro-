import type { GameData } from '../types';

export const generateGame = async (
  userInput: string,
  numSpaces: number,
  numCards: number,
  learningLevel: string = 'Geral'
): Promise<GameData> => {
  const response = await fetch('/api/generate-game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userInput, numSpaces, numCards, learningLevel }),
  });

  if (!response.ok) {
    const errorData = await response
      .json()
      .catch(() => ({ error: 'Não foi possível gerar o jogo.' }));
    throw new Error(errorData.error || 'Não foi possível gerar o jogo.');
  }

  const data = await response.json();
  return data as GameData;
};
