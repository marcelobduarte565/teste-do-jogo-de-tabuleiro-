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

  const rawText = await response.text();
  let parsed: any = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    throw new Error(parsed?.error || 'Não foi possível gerar o jogo.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error(
      'O servidor retornou uma resposta inesperada (HTML em vez de JSON), normalmente porque estava reiniciando ou a sessão expirou. Recarregue a página e tente novamente.'
    );
  }

  return parsed as GameData;
};
