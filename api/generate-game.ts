import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI, Type } from '@google/genai';

export const config = {
  maxDuration: 60,
};

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const BNCC_EF_REGEX = /^EF\d{2}[A-Z]{2}\d{2}$/;
const DEFAULT_THEME_COLORS = ['#0D9488', '#F59E0B', '#F3F4F6'];

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  let str = val.trim();
  // Remove word repetition loops (e.g. "PROLONGADA PROLONGADA PROLONGADA")
  str = str.replace(/(\b[\wÀ-ÿ]+\b)(?:\s+\1){2,}/gi, '$1');
  // Remove 2-word phrase repetition loops
  str = str.replace(/(\b[\wÀ-ÿ]+\s+[\wÀ-ÿ]+\b)(?:\s+\1){2,}/gi, '$1');
  if (str.length > maxLen) {
    str = str.substring(0, maxLen - 3).trim() + '...';
  }
  return str;
}

function cleanOptionPrefix(val: string): string {
  return val.replace(/^(\(?\[?[A-Da-d0-9]\)?\]?[\)\.\:\-\s]+)\s*/, '').trim();
}

function isBnccCoherentWithLevel(code: string, learningLevel: string): boolean {
  const normalizedCode = code.trim().toUpperCase();
  if (!BNCC_EF_REGEX.test(normalizedCode)) {
    return false;
  }

  const digits = normalizedCode.slice(2, 4);
  const d1 = parseInt(digits[0], 10);
  const d2 = parseInt(digits[1], 10);

  let validYears: number[] = [];
  if (d1 === 0 && d2 >= 1 && d2 <= 9) {
    validYears = [d2];
  } else if (d1 >= 1 && d2 <= 9 && d1 < d2) {
    for (let y = d1; y <= d2; y++) {
      validYears.push(y);
    }
  } else {
    return false;
  }

  const levelLower = learningLevel.toLowerCase();

  // Códigos EF são exclusivos do Ensino Fundamental
  if (levelLower.includes('educação infantil') || levelLower.includes('educacao infantil') || levelLower.includes('ensino médio') || levelLower.includes('ensino medio')) {
    return false;
  }

  const gradeMatch = levelLower.match(/(\d)\s*[ºo°]?\s*ano/);
  if (gradeMatch) {
    const selectedGrade = parseInt(gradeMatch[1], 10);
    return validYears.includes(selectedGrade);
  }

  return true;
}

function parseGeminiError(error: any): { status: number; message: string } {
  const rawMessage = typeof error?.message === 'string' ? error.message : String(error || '');
  let code = typeof error?.status === 'number' ? error.status : 500;
  let innerMessage = rawMessage;

  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed?.error) {
      if (typeof parsed.error.code === 'number') code = parsed.error.code;
      if (typeof parsed.error.message === 'string') innerMessage = parsed.error.message;
    }
  } catch {
    // rawMessage is not JSON
  }

  const lower = innerMessage.toLowerCase();

  if (code === 429 || (lower.includes('resource_exhausted') && code !== 402) || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Limite diário de uso atingido. Tente novamente mais tarde.',
    };
  }

  if (code === 402 || lower.includes('prepayment credits are depleted')) {
    return {
      status: 402,
      message: 'Os créditos da chave da API Gemini acabaram. Verifique o faturamento ou configure outra chave no painel de variáveis de ambiente.',
    };
  }

  if (
    code === 401 ||
    code === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return {
      status: 403,
      message: 'Chave da API Gemini inválida ou sem permissão. Verifique a variável GEMINI_API_KEY.',
    };
  }

  if (code === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      message: 'O modelo configurado em GEMINI_MODEL não foi encontrado ou não está disponível para esta chave.',
    };
  }

  return {
    status: code >= 400 && code < 600 ? code : 500,
    message: 'Não foi possível gerar o jogo com a IA no momento. Tente novamente em instantes.',
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'Chave da API do Gemini não configurada no servidor (GEMINI_API_KEY).',
    });
  }

  const body = typeof req.body === 'string' ? (() => {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  })() : req.body;

  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Corpo da requisição inválido.' });
  }

  const { userInput, numSpaces, numCards, learningLevel = 'Geral' } = body;

  // Validação rigorosa de entrada
  if (typeof userInput !== 'string' || userInput.trim().length === 0) {
    return res.status(400).json({ error: 'Por favor, informe um tema para o jogo.' });
  }

  const trimmedInput = userInput.trim();
  if (trimmedInput.length > 300) {
    return res.status(400).json({
      error: 'O tema do jogo deve ter no máximo 300 caracteres.',
    });
  }

  const parsedSpaces = Number(numSpaces);
  if (!Number.isInteger(parsedSpaces) || parsedSpaces < 10 || parsedSpaces > 60) {
    return res.status(400).json({
      error: 'A quantidade de casas do tabuleiro deve ser um número inteiro entre 10 e 60.',
    });
  }

  const parsedCards = Number(numCards);
  if (!Number.isInteger(parsedCards) || parsedCards < 4 || parsedCards > 40) {
    return res.status(400).json({
      error: 'A quantidade de cartas deve ser um número inteiro entre 4 e 40.',
    });
  }

  const safeLearningLevel =
    typeof learningLevel === 'string' && learningLevel.trim().length > 0
      ? learningLevel.trim().slice(0, 100)
      : 'Geral';

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      description: { type: Type.STRING },
      themeColors: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      bncc: {
        type: Type.OBJECT,
        properties: {
          code: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ['code', 'description'],
      },
      rules: { type: Type.STRING },
      board: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.INTEGER },
            type: {
              type: Type.STRING,
              enum: ['start', 'finish', 'bonus', 'penalty', 'challenge', 'empty'],
            },
            title: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ['id', 'type', 'title', 'description'],
        },
      },
      cards: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING },
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            answer: { type: Type.STRING },
          },
          required: ['type', 'title', 'description'],
        },
      },
    },
    required: ['title', 'description', 'bncc', 'rules', 'board', 'cards'],
  };

  const bonusSpacesCount = Math.max(2, Math.round(parsedSpaces * 0.2));
  const penaltySpacesCount = Math.max(2, Math.round(parsedSpaces * 0.2));
  const challengeSpacesCount = Math.max(3, Math.round(parsedSpaces * 0.4));

  const challengeCardsCount = Math.max(2, Math.round(parsedCards * 0.6));
  const bonusCardsCount = Math.max(1, Math.round(parsedCards * 0.2));
  const penaltyCardsCount = Math.max(1, parsedCards - challengeCardsCount - bonusCardsCount);

  const prompt = `
Você é um especialista em Gamificação Educacional e Design Pedagógico no Brasil.
Crie um jogo de tabuleiro pedagógico completo, divertido e pronto para uso em sala de aula sobre o tema: "${trimmedInput}".
Todo o conteúdo deve ser escrito exclusivamente em português do Brasil, com linguagem e profundidade adequadas ao nível informado: ${safeLearningLevel}.

REQUISITOS OBRIGATÓRIOS:

1. IDENTIDADE E CORES DO TEMA:
   - "title": título criativo e claro do jogo.
   - "description": descrição pedagógica breve (2 a 3 frases).
   - "themeColors": array com exatamente 3 cores em hexadecimal (#RRGGBB) harmoniosas com o tema: [corPrimaria, corSecundaria, corFundoClara].

2. BNCC:
   - Indique UMA habilidade da BNCC adequada ao tema e ao nível ${safeLearningLevel}, com o campo "code" no formato oficial (ex.: EF07GE05) e "description" com a descrição correspondente.
   - Se não tiver certeza da habilidade exata, escolha a mais próxima e não invente códigos.

3. REGRAS ("rules"):
   - Escreva regras curtas, objetivas e jogáveis em sala de aula, para 2 a 6 jogadores utilizando um dado comum (6 lados).
   - Explique preparação, turno do jogador, uso das casas especiais (Desafio, Bônus, Revés) e condição de vitória.

4. TABULEIRO ("board" com EXATAMENTE ${parsedSpaces} casas):
   - Os "id" devem ser sequenciais começando em 1 até ${parsedSpaces}.
   - A primeira casa (id: 1) DEVE ter type: "start".
   - A última casa (id: ${parsedSpaces}) DEVE ter type: "finish".
   - Casas intermediárias (id: 2 até ${parsedSpaces - 1}) distribuídas de forma equilibrada:
     * ~${challengeSpacesCount} casas "challenge" (tire uma carta de desafio)
     * ~${bonusSpacesCount} casas "bonus" (vantagem temática: avance casas ou jogue novamente)
     * ~${penaltySpacesCount} casas "penalty" (obstáculo temático: volte casas ou passe a vez)
     * demais casas como "empty" (caminho livre)
   - Use ESTRITAMENTE os tipos: "start", "finish", "bonus", "penalty", "challenge" ou "empty".

5. BARALHO DE CARTAS ("cards" com EXATAMENTE ${parsedCards} cartas):
   - ${challengeCardsCount} cartas de tipo "Desafio":
     * "description": pergunta clara, direta e concisa (máximo 2 a 3 linhas).
     * "options": EXATAMENTE 4 alternativas curtas e distintas, SEM prefixos como "A)", "B)", "C)", "D)" ou números.
     * "answer": DEVE ser idêntico, letra por letra, a uma das 4 alternativas listadas em "options".
   - ${bonusCardsCount} cartas de tipo "Sorte": vantagem temática clara (ex.: avance 2 casas), com "options": [] e "answer": "".
   - ${penaltyCardsCount} cartas de tipo "Revés": contratempo temático claro (ex.: volte 1 casa), com "options": [] e "answer": "".

Gere todas as ${parsedSpaces} casas e todas as ${parsedCards} cartas sem omitir itens.
  `.trim();

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema,
        temperature: 0.7,
        maxOutputTokens: 8192,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return res.status(502).json({
        error: 'A IA retornou uma resposta vazia. Por favor, tente novamente.',
      });
    }

    let text = rawText.trim();
    if (text.startsWith('```json')) {
      text = text.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (text.startsWith('```')) {
      text = text.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    let gameData: any;
    try {
      gameData = JSON.parse(text);
    } catch {
      return res.status(502).json({
        error: 'Não foi possível interpretar a resposta gerada pela IA. Tente novamente.',
      });
    }

    // 1. Validar e normalizar título, descrição, regras e cores do tema
    const title = sanitizeText(gameData.title || trimmedInput, 80);
    const description = sanitizeText(
      gameData.description || `Jogo de tabuleiro educativo sobre ${trimmedInput}.`,
      360
    );
    const rules = sanitizeText(
      gameData.rules ||
        'Para 2 a 6 jogadores com 1 dado. Posicione os peões no Início, role o dado na sua vez e cumpra a ação da casa onde parar. Quem chegar primeiro à Chegada vence.',
      3000
    );

    const rawColors = Array.isArray(gameData.themeColors) ? gameData.themeColors : [];
    const validColors = rawColors
      .filter((c: unknown): c is string => typeof c === 'string' && HEX_COLOR_REGEX.test(c.trim()))
      .map((c: string) => c.trim());
    const themeColors =
      validColors.length >= 3
        ? validColors.slice(0, 3)
        : [
            validColors[0] || DEFAULT_THEME_COLORS[0],
            validColors[1] || DEFAULT_THEME_COLORS[1],
            validColors[2] || DEFAULT_THEME_COLORS[2],
          ];

    // 2. Validar BNCC
    const rawBncc = gameData.bncc && typeof gameData.bncc === 'object' ? gameData.bncc : {};
    const bnccCode = typeof rawBncc.code === 'string' ? rawBncc.code.trim().toUpperCase() : '';
    const bnccDesc = sanitizeText(
      rawBncc.description || 'Habilidade pedagógica relacionada ao tema da atividade.',
      450
    );
    const bnccCoherent = isBnccCoherentWithLevel(bnccCode, safeLearningLevel);
    const bncc: { code: string; description: string; verificar?: boolean } = {
      code: bnccCode || 'Não informado',
      description: bnccDesc,
      ...(bnccCoherent ? {} : { verificar: true }),
    };

    // 3. Normalizar Tabuleiro (ids sequenciais 1..parsedSpaces, 1ª start, última finish)
    const allowedTypes = new Set(['start', 'finish', 'bonus', 'penalty', 'challenge', 'empty']);
    const rawBoard = Array.isArray(gameData.board) ? gameData.board : [];
    const fallbackMiddleTypes: Array<'challenge' | 'bonus' | 'penalty' | 'empty'> = [
      'challenge',
      'bonus',
      'challenge',
      'penalty',
      'empty',
    ];

    const normalizedBoard = Array.from({ length: parsedSpaces }, (_, idx) => {
      const id = idx + 1;
      const source = rawBoard[idx] && typeof rawBoard[idx] === 'object' ? rawBoard[idx] : {};

      let spaceType: 'start' | 'finish' | 'bonus' | 'penalty' | 'challenge' | 'empty';
      if (id === 1) {
        spaceType = 'start';
      } else if (id === parsedSpaces) {
        spaceType = 'finish';
      } else if (
        typeof source.type === 'string' &&
        allowedTypes.has(source.type) &&
        source.type !== 'start' &&
        source.type !== 'finish'
      ) {
        spaceType = source.type as 'bonus' | 'penalty' | 'challenge' | 'empty';
      } else {
        spaceType = fallbackMiddleTypes[(idx - 1) % fallbackMiddleTypes.length];
      }

      const defaultTitle =
        spaceType === 'start'
          ? 'Início'
          : spaceType === 'finish'
          ? 'Chegada'
          : spaceType === 'bonus'
          ? 'Bônus'
          : spaceType === 'penalty'
          ? 'Revés'
          : spaceType === 'challenge'
          ? 'Desafio'
          : `Casa ${id}`;

      const defaultDesc =
        spaceType === 'start'
          ? 'Ponto de partida da aventura!'
          : spaceType === 'finish'
          ? 'Parabéns! Você completou o percurso.'
          : spaceType === 'bonus'
          ? 'Avance 1 casa!'
          : spaceType === 'penalty'
          ? 'Volte 1 casa.'
          : spaceType === 'challenge'
          ? 'Retire uma carta de desafio!'
          : 'Caminho livre. Siga em frente.';

      return {
        id,
        type: spaceType,
        title: sanitizeText(source.title || defaultTitle, 40),
        description: sanitizeText(source.description || defaultDesc, 120),
      };
    });

    // 4. Normalizar e validar Cartas
    const rawCards = Array.isArray(gameData.cards) ? gameData.cards : [];
    const normalizedCards = rawCards.slice(0, parsedCards).map((c: any, idx: number) => {
      const cardType = sanitizeText(c?.type || 'Desafio', 25) || 'Desafio';
      const isChallengeCard =
        cardType.toLowerCase().includes('desafio') ||
        cardType.toLowerCase().includes('pergunta') ||
        cardType.toLowerCase().includes('quiz');

      const rawOptions = Array.isArray(c?.options) ? c.options : [];
      const cleanedOptions = rawOptions
        .map((opt: unknown) => cleanOptionPrefix(sanitizeText(opt, 90)))
        .filter((opt: string) => opt.length > 0)
        .slice(0, 4);

      const rawAnswer =
        typeof c?.answer === 'string' ? cleanOptionPrefix(sanitizeText(c.answer, 90)) : '';

      let finalAnswer: string | null = rawAnswer || null;
      let revisar = false;

      if (cleanedOptions.length > 0 || isChallengeCard) {
        if (cleanedOptions.length > 0 && rawAnswer && cleanedOptions.includes(rawAnswer)) {
          finalAnswer = rawAnswer;
        } else {
          finalAnswer = null;
          revisar = true;
        }
      }

      return {
        type: cardType,
        title: sanitizeText(c?.title || `Carta ${idx + 1}`, 45),
        description: sanitizeText(c?.description || 'Ação da carta do jogo.', 200),
        options: cleanedOptions,
        answer: finalAnswer,
        ...(revisar ? { revisar: true } : {}),
      };
    });

    // Complementar se a IA retornou menos cartas que o solicitado
    const complementPattern = ['Sorte', 'Revés'] as const;
    let compIdx = 0;
    while (normalizedCards.length < parsedCards) {
      const compType = complementPattern[compIdx % complementPattern.length];
      compIdx++;
      if (compType === 'Sorte') {
        normalizedCards.push({
          type: 'Sorte',
          title: `Impulso em ${title}`.slice(0, 45),
          description: 'Ótimo trabalho em equipe! Avance 2 casas no tabuleiro.',
          options: [],
          answer: null,
        });
      } else {
        normalizedCards.push({
          type: 'Revés',
          title: `Revisão de ${title}`.slice(0, 45),
          description: 'Hora de revisar o conteúdo com a turma. Volte 1 casa.',
          options: [],
          answer: null,
        });
      }
    }

    return res.status(200).json({
      title,
      description,
      themeColors,
      bncc,
      rules,
      board: normalizedBoard,
      cards: normalizedCards,
    });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    console.warn(`[api/generate-game] Falha (${parsed.status}): ${parsed.message}`);
    return res.status(parsed.status).json({ error: parsed.message });
  }
}
