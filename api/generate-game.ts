import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import * as fs from 'fs';
import * as path from 'path';

export const config = {
  maxDuration: 60,
};

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const DEFAULT_THEME_COLORS = ['#0D9488', '#F59E0B', '#F3F4F6'];

interface BnccSkillEntry {
  code: string;
  ano: string;
  gradeNumber: number | null;
  unidadeTematica: string;
  text: string;
}

let cachedBnccSkills: BnccSkillEntry[] | null = null;

function extractGradeNumber(label: string): number | null {
  const lower = label.toLowerCase();
  if (
    lower.includes('educação infantil') ||
    lower.includes('educacao infantil') ||
    lower.includes('ensino médio') ||
    lower.includes('ensino medio')
  ) {
    return null;
  }
  const match = lower.match(/(\d)\s*[ºo°]?\s*ano/);
  if (match) {
    const num = parseInt(match[1], 10);
    return num >= 1 && num <= 9 ? num : null;
  }
  const plainDigit = lower.trim().match(/^(\d)$/);
  if (plainDigit) {
    const num = parseInt(plainDigit[1], 10);
    return num >= 1 && num <= 9 ? num : null;
  }
  return null;
}

function loadBnccSkills(): BnccSkillEntry[] {
  if (cachedBnccSkills) {
    return cachedBnccSkills;
  }

  const filePath = path.join(process.cwd(), 'data', 'bncc-geografia.md');
  if (!fs.existsSync(filePath)) {
    return [];
  }

  const raw = fs.readFileSync(filePath, 'utf-8');
  const entries: BnccSkillEntry[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const parts = line.split('|').map((part) => part.trim());
    if (parts.length < 4) continue;

    const [rawCode, ano, unidadeTematica, ...textParts] = parts;
    const code = rawCode.replace(/^\(|\)$/g, '').trim().toUpperCase();
    const text = textParts.join(' | ').trim();

    if (!code || !ano || !text) continue;

    entries.push({
      code,
      ano,
      gradeNumber: extractGradeNumber(ano),
      unidadeTematica,
      text,
    });
  }

  cachedBnccSkills = entries;
  return entries;
}

function filterBnccByLearningLevel(skills: BnccSkillEntry[], learningLevel: string): BnccSkillEntry[] {
  const targetGrade = extractGradeNumber(learningLevel);
  if (targetGrade === null) {
    return [];
  }
  return skills.filter((skill) => skill.gradeNumber === targetGrade);
}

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
    lower.includes('api key not valid') ||
    lower.includes('api key')
  ) {
    return {
      status: 403,
      message: 'Chave da API Gemini inválida ou sem permissão. Verifique se a variável GEMINI_API_KEY em Settings > Secrets é uma chave válida do Google AI Studio (começa com "AIza...").',
    };
  }

  if (code === 404 || lower.includes('not_found')) {
    return {
      status: 404,
      message: `O modelo configurado em GEMINI_MODEL não foi encontrado ou não está disponível para esta chave (${innerMessage}).`,
    };
  }

  if (code === 400) {
    return {
      status: 400,
      message: `Requisição rejeitada pela API Gemini (400): ${innerMessage}`,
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

  const body =
    typeof req.body === 'string'
      ? (() => {
          try {
            return JSON.parse(req.body);
          } catch {
            return null;
          }
        })()
      : req.body;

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

  // Carrega e filtra as habilidades oficiais da BNCC do arquivo de referência
  const allBnccSkills = loadBnccSkills();
  const filteredBnccSkills = filterBnccByLearningLevel(allBnccSkills, safeLearningLevel);
  const hasBnccForLevel = filteredBnccSkills.length > 0;

  const DEFAULT_MODEL = 'gemini-3.1-flash-lite';
  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const isValidModelId = Boolean(configuredModel && /^gemini-[a-zA-Z0-9._-]+$/.test(configuredModel));
  const model = isValidModelId && configuredModel ? configuredModel : DEFAULT_MODEL;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const schemaProperties: Record<string, any> = {
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    themeColors: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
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
  };

  const requiredFields = ['title', 'description', 'rules', 'board', 'cards'];

  if (hasBnccForLevel) {
    schemaProperties.bncc = {
      type: Type.OBJECT,
      properties: {
        code: { type: Type.STRING },
      },
      required: ['code'],
    };
    requiredFields.push('bncc');
  }

  const responseSchema = {
    type: Type.OBJECT,
    properties: schemaProperties,
    required: requiredFields,
  };

  const bonusSpacesCount = Math.max(2, Math.round(parsedSpaces * 0.2));
  const penaltySpacesCount = Math.max(2, Math.round(parsedSpaces * 0.2));
  const challengeSpacesCount = Math.max(3, Math.round(parsedSpaces * 0.4));

  const challengeCardsCount = Math.max(2, Math.round(parsedCards * 0.6));
  const bonusCardsCount = Math.max(1, Math.round(parsedCards * 0.2));
  const penaltyCardsCount = Math.max(1, parsedCards - challengeCardsCount - bonusCardsCount);

  const bnccPromptSection = hasBnccForLevel
    ? `
2. BNCC (LISTA OFICIAL PARA ${safeLearningLevel}):
   Escolha UMA habilidade desta lista, a mais adequada ao tema. Responda apenas com o código. Não use códigos fora da lista.
${filteredBnccSkills.map((s) => `   - ${s.code}: ${s.text}`).join('\n')}
`
    : '';

  const prompt = `
Você é um professor de Geografia especialista em gamificação educacional e Design Pedagógico no Brasil.
Crie um jogo de tabuleiro pedagógico completo de Geografia, divertido e pronto para uso em sala de aula sobre o tema: "${trimmedInput}".
Todo o conteúdo deve ser escrito exclusivamente em português do Brasil, com linguagem e profundidade adequadas ao nível informado: ${safeLearningLevel}.
Todo o conteúdo das cartas deve ser exclusivamente de Geografia.

REQUISITOS OBRIGATÓRIOS:

1. IDENTIDADE E CORES DO TEMA:
   - "title": título criativo e claro do jogo.
   - "description": descrição pedagógica breve (2 a 3 frases).
   - "themeColors": array com exatamente 3 cores em hexadecimal (#RRGGBB) harmoniosas com o tema: [corPrimaria, corSecundaria, corFundoClara].
${bnccPromptSection}
${hasBnccForLevel ? '3' : '2'}. REGRAS ("rules"):
   - Escreva regras curtas, objetivas e jogáveis em sala de aula, para 2 a 6 jogadores utilizando um dado comum (6 lados).
   - Explique preparação, turno do jogador, uso das casas especiais (Desafio, Bônus, Revés) e condição de vitória.

${hasBnccForLevel ? '4' : '3'}. TABULEIRO ("board" com EXATAMENTE ${parsedSpaces} casas):
   - Os "id" devem ser sequenciais começando em 1 até ${parsedSpaces}.
   - A primeira casa (id: 1) DEVE ter type: "start".
   - A última casa (id: ${parsedSpaces}) DEVE ter type: "finish".
   - Casas intermediárias (id: 2 até ${parsedSpaces - 1}) distribuídas de forma equilibrada:
     * ~${challengeSpacesCount} casas "challenge" (tire uma carta de desafio)
     * ~${bonusSpacesCount} casas "bonus" (vantagem temática: avance casas ou jogue novamente)
     * ~${penaltySpacesCount} casas "penalty" (obstáculo temático: volte casas ou passe a vez)
     * demais casas como "empty" (caminho livre)
   - Use ESTRITAMENTE os tipos: "start", "finish", "bonus", "penalty", "challenge" ou "empty".

${hasBnccForLevel ? '5' : '4'}. BARALHO DE CARTAS ("cards" com EXATAMENTE ${parsedCards} cartas):
   - ${challengeCardsCount} cartas de tipo "Desafio":
     * "description": pergunta clara, direta e concisa (máximo 2 a 3 linhas).
     * "options": EXATAMENTE 4 alternativas curtas e distintas, SEM prefixos como "A)", "B)", "C)", "D)" ou números.
     * "answer": DEVE ser idêntico, letra por letra, a uma das 4 alternativas listadas em "options".
   - ${bonusCardsCount} cartas de tipo "Sorte": vantagem temática clara (ex.: avance 2 casas), com "options": [] e "answer": "".
   - ${penaltyCardsCount} cartas de tipo "Revés": contratempo temático claro (ex.: volte 1 casa), com "options": [] e "answer": "".

Gere todas as ${parsedSpaces} casas e todas as ${parsedCards} cartas sem omitir itens.
  `.trim();

  try {
    const generateWithModel = (targetModel: string) => {
      const thinkingConfig =
        targetModel.includes('flash-lite') || targetModel.startsWith('gemini-4-')
          ? { thinkingLevel: ThinkingLevel.LOW }
          : undefined;

      return ai.models.generateContent({
        model: targetModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema,
          temperature: 0.4,
          maxOutputTokens: 8192,
          ...(thinkingConfig ? { thinkingConfig } : {}),
        },
      });
    };

    let usedModel = model;
    let response;
    try {
      response = await generateWithModel(model);
    } catch (modelErr: any) {
      const parsedModelErr = parseGeminiError(modelErr);
      const isModelIssue =
        parsedModelErr.status === 404 ||
        parsedModelErr.message.toLowerCase().includes('unexpected model name format');
      if (isModelIssue && model !== DEFAULT_MODEL) {
        console.warn(
          `[api/generate-game] Modelo "${model}" indisponível (${parsedModelErr.status}); usando fallback "${DEFAULT_MODEL}".`
        );
        usedModel = DEFAULT_MODEL;
        response = await generateWithModel(DEFAULT_MODEL);
      } else {
        throw modelErr;
      }
    }

    const usage = response.usageMetadata;
    if (usage) {
      console.log(
        `[api/generate-game] model=${usedModel} input=${usage.promptTokenCount ?? 0} output=${usage.candidatesTokenCount ?? 0} thoughts=${usage.thoughtsTokenCount ?? 0} total=${usage.totalTokenCount ?? 0}`
      );
      res.setHeader('X-Gemini-Model', usedModel);
      res.setHeader(
        'X-Token-Usage',
        JSON.stringify({
          input: usage.promptTokenCount ?? 0,
          output: usage.candidatesTokenCount ?? 0,
          thoughts: usage.thoughtsTokenCount ?? 0,
          total: usage.totalTokenCount ?? 0,
        })
      );
    }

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

    // 2. Resolver BNCC exclusivamente a partir do arquivo de referência oficial (nunca usar descrição da IA)
    let bncc: { code: string; description: string; verificar?: boolean } | null = null;
    if (hasBnccForLevel) {
      const rawCode =
        typeof gameData.bncc?.code === 'string'
          ? gameData.bncc.code.trim().replace(/^\(|\)$/g, '').toUpperCase()
          : '';
      const matchedSkill = filteredBnccSkills.find((s) => s.code === rawCode);

      if (matchedSkill) {
        bncc = {
          code: matchedSkill.code,
          description: matchedSkill.text,
        };
      } else {
        bncc = {
          code: rawCode,
          description: '',
          verificar: true,
        };
      }
    }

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
        if (isChallengeCard && cleanedOptions.length !== 4) {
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
          revisar: true,
        });
      } else {
        normalizedCards.push({
          type: 'Revés',
          title: `Revisão de ${title}`.slice(0, 45),
          description: 'Hora de revisar o conteúdo com a turma. Volte 1 casa.',
          options: [],
          answer: null,
          revisar: true,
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
