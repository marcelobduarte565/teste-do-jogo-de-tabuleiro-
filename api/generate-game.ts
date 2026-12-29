import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import * as fs from 'fs';
import * as path from 'path';

export const config = {
  maxDuration: 60,
};

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const DEFAULT_THEME_COLORS = ['#0D9488', '#F59E0B', '#F3F4F6'];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const IMAGE_USER_AGENT =
  'GeradorJogosGeografia/1.0 (https://teste-do-jogo-de-tabuleiro.vercel.app; projeto educacional PROFGEO)';

// ---------------------------------------------------------------------------
// Banco de imagens (data/banco-imagens.json, gerado por scripts/build-image-bank.py
// a partir da planilha "Banco de imagens de Geografia - BNCC"). Só contém imagens
// com licença aberta. A escolha é feita em código, sem custo de IA.
// ---------------------------------------------------------------------------

interface BankImage {
  id: string;
  title: string;
  keywords: string[];
  theme: string;
  content: string;
  type: string;
  place: string;
  skills: string[];
  source: string;
  author: string;
  license: string;
  sourceUrl: string;
  imageUrl: string;
  thumbUrl?: string;
  foreignText?: boolean;
}

export interface ImageCredit {
  id: string;
  title: string;
  author: string;
  license: string;
  source: string;
  sourceUrl: string;
}

let cachedImageBank: BankImage[] | null = null;

function loadImageBank(): BankImage[] {
  if (cachedImageBank) return cachedImageBank;
  try {
    const filePath = path.join(process.cwd(), 'data', 'banco-imagens.json');
    if (!fs.existsSync(filePath)) {
      cachedImageBank = [];
      return cachedImageBank;
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    cachedImageBank = Array.isArray(parsed)
      ? parsed.filter((img: any) => img && typeof img.imageUrl === 'string' && Array.isArray(img.skills))
      : [];
  } catch (err) {
    console.warn('[api/generate-game] Falha ao ler o banco de imagens:', err);
    cachedImageBank = [];
  }
  return cachedImageBank;
}

const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'um', 'uma',
  'para', 'por', 'com', 'sem', 'sobre', 'entre', 'ao', 'aos', 'que', 'se', 'sua', 'seu', 'suas', 'seus',
  'jogo', 'tabuleiro', 'geografia', 'ano', 'anos', 'turma', 'aula', 'brasileiro', 'brasileira',
]);

function normalizeToken(word: string): string {
  let w = word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (w.length > 4 && w.endsWith('oes')) w = w.slice(0, -3) + 'ao';
  else if (w.length > 4 && w.endsWith('aes')) w = w.slice(0, -3) + 'ao';
  else if (w.length > 4 && w.endsWith('is')) w = w.slice(0, -2) + 'l';
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1);
  return w;
}

function tokenize(text: string): string[] {
  return (text || '')
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3)
    .map(normalizeToken)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function scoreImage(img: BankImage, queryTokens: Set<string>): number {
  if (queryTokens.size === 0) return 0;
  let score = 0;
  const strong = new Set([...img.keywords.flatMap(tokenize), ...tokenize(img.title)]);
  const weak = new Set([...tokenize(img.content), ...tokenize(img.theme), ...tokenize(img.place)]);
  for (const t of queryTokens) {
    if (strong.has(t)) score += 3;
    else if (weak.has(t)) score += 1;
  }
  if (img.foreignText) score -= 1; // imagem com texto em outra língua: só se não houver melhor
  return score;
}

/**
 * Escolhe a imagem do banco: primeiro entre as imagens ligadas à habilidade BNCC do jogo,
 * depois entre as do mesmo ano; desempata pela proximidade com o tema e o título.
 */
function selectBankImage(
  bank: BankImage[],
  themeText: string,
  bnccCode: string | null,
  gradeNumber: number | null
): BankImage | null {
  if (bank.length === 0) return null;
  const queryTokens = new Set(tokenize(themeText));

  const pickBest = (pool: BankImage[], minScore: number): BankImage | null => {
    if (pool.length === 0) return null;
    const scored = pool.map((img) => ({ img, score: scoreImage(img, queryTokens) }));
    const best = Math.max(...scored.map((s) => s.score));
    if (best < minScore) return null;
    const top = scored.filter((s) => s.score === best);
    return top[Math.floor(Math.random() * top.length)].img;
  };

  if (bnccCode) {
    const bySkill = bank.filter((img) => img.skills.includes(bnccCode));
    const chosen = pickBest(bySkill, -Infinity);
    if (chosen) return chosen;
  }

  if (gradeNumber) {
    const gradePrefix = `EF0${gradeNumber}GE`;
    const byGrade = bank.filter((img) => img.skills.some((c) => c.startsWith(gradePrefix)));
    const chosen = pickBest(byGrade, 1);
    if (chosen) return chosen;
  }

  // Sem BNCC (ex.: "Livre / Geral"): só usa imagem se combinar com o tema
  return pickBest(bank, 3);
}

function isSafeExternalImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function downloadImageAsDataUrl(imageUrl: string): Promise<string | null> {
  if (!isSafeExternalImageUrl(imageUrl)) {
    return null;
  }

  try {
    const response = await fetch(imageUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: 'image/jpeg,image/png,image/*;q=0.8',
        'User-Agent': IMAGE_USER_AGENT,
      },
    });

    if (!response.ok) {
      return null;
    }

    if (response.url && !isSafeExternalImageUrl(response.url)) {
      return null;
    }

    const rawContentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    let mimeType: 'image/jpeg' | 'image/png' | null = null;
    if (rawContentType === 'image/jpeg' || rawContentType === 'image/jpg') {
      mimeType = 'image/jpeg';
    } else if (rawContentType === 'image/png') {
      mimeType = 'image/png';
    } else {
      return null;
    }

    const contentLengthHeader = response.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredSize = parseInt(contentLengthHeader, 10);
      if (Number.isFinite(declaredSize) && declaredSize > MAX_IMAGE_BYTES) {
        return null;
      }
    }

    let buffer: Buffer;
    if (response.body) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > MAX_IMAGE_BYTES) {
            await reader.cancel().catch(() => {});
            return null;
          }
          chunks.push(value);
        }
      }
      buffer = Buffer.concat(chunks, totalBytes);
    } else {
      const arrayBuf = await response.arrayBuffer();
      if (arrayBuf.byteLength > MAX_IMAGE_BYTES) {
        return null;
      }
      buffer = Buffer.from(arrayBuf);
    }

    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }

    return `data:${mimeType};base64,${buffer.toString('base64')}`;
  } catch (err) {
    console.warn('[api/generate-game] Falha ao baixar imagem selecionada:', err);
    return null;
  }
}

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
  return val
    .replace(/^(?:\([A-Da-d0-9]\)|\[[A-Da-d0-9]\]|[A-Da-d0-9][\)\.\:\]]|[A-Da-d0-9]\s*-\s+)\s*/, '')
    .trim();
}

function normalizeForMatch(val: string): string {
  return val
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s]+/g, ' ')
    .replace(/[.;:!?]+$/g, '')
    .trim();
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Sequência equilibrada de posições (0..3) para a alternativa correta: cada posição
// aparece o mesmo número de vezes (±1), em ordem embaralhada.
function buildBalancedAnswerSlots(count: number): number[] {
  const slots: number[] = [];
  while (slots.length < count) {
    slots.push(...shuffleArray([0, 1, 2, 3]));
  }
  return shuffleArray(slots.slice(0, count));
}

// Reposiciona a alternativa correta no índice indicado e embaralha as demais.
// Os modelos de IA tendem a colocar a resposta certa sempre em primeiro lugar.
function placeAnswerAt(options: string[], answer: string, targetIndex: number): string[] {
  const answerIdx = options.indexOf(answer);
  if (answerIdx === -1 || options.length < 2) return options;
  const others = shuffleArray(options.filter((_, i) => i !== answerIdx));
  const target = Math.min(Math.max(targetIndex, 0), options.length - 1);
  others.splice(target, 0, answer);
  return others;
}

function resolveMatchingAnswer(rawAnswer: string, options: string[]): string | null {
  if (!rawAnswer) return null;
  const trimmed = rawAnswer.trim();
  if (options.length === 0) return trimmed;

  // 1. Correspondência exata
  const cleaned = cleanOptionPrefix(trimmed);
  if (cleaned && options.includes(cleaned)) return cleaned;
  if (options.includes(trimmed)) return trimmed;

  // 2. Correspondência normalizada (ignora maiúsculas, acentos e pontuação final)
  const normAns = normalizeForMatch(cleaned || trimmed);
  if (normAns) {
    const exactNorm = options.find((opt) => normalizeForMatch(opt) === normAns);
    if (exactNorm) return exactNorm;
  }

  // 3. Referência por letra ou número (ex: "A", "B)", "Alternativa C", "Opção 2")
  const letterMatch = trimmed.match(
    /^(?:alternativa|op[cç][aã]o|letra|resposta)?\s*[\(\[]?([A-Da-d1-4])[\)\]\.\:\-]?$/i
  );
  if (letterMatch) {
    const token = letterMatch[1].toUpperCase();
    const idx = /^[1-4]$/.test(token)
      ? parseInt(token, 10) - 1
      : token.charCodeAt(0) - 'A'.charCodeAt(0);
    if (idx >= 0 && idx < options.length) {
      return options[idx];
    }
  }

  // 4. Prefixo / inclusão única (ex: quando resposta vem com comentário extra ou truncada)
  if (normAns.length >= 3) {
    const matches = options.filter((opt) => {
      const normOpt = normalizeForMatch(opt);
      return normOpt.length >= 3 && (normOpt.startsWith(normAns) || normAns.startsWith(normOpt));
    });
    if (matches.length === 1) return matches[0];
  }

  return null;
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

  // Banco de imagens local (licenças abertas); a escolha é feita em código, sem custo de IA
  const imageBank = loadImageBank();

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
        required: ['type', 'title', 'description', 'options', 'answer'],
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
    const answerSlots = buildBalancedAnswerSlots(parsedCards);
    let answerSlotCursor = 0;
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
        typeof c?.answer === 'string' ? sanitizeText(c.answer, 90) : '';

      let finalAnswer: string | null = null;
      let revisar = false;

      if (cleanedOptions.length > 0) {
        const matched = resolveMatchingAnswer(rawAnswer, cleanedOptions);
        if (matched) {
          finalAnswer = matched;
        } else {
          finalAnswer = null;
          revisar = true;
        }
        if (isChallengeCard && cleanedOptions.length !== 4) {
          revisar = true;
        }
      } else if (isChallengeCard) {
        if (rawAnswer) {
          finalAnswer = cleanOptionPrefix(rawAnswer) || rawAnswer;
        } else {
          finalAnswer = null;
          revisar = true;
        }
      }

      // Distribui a alternativa correta de forma equilibrada entre A, B, C e D
      const finalOptions =
        finalAnswer && cleanedOptions.includes(finalAnswer)
          ? placeAnswerAt(cleanedOptions, finalAnswer, answerSlots[answerSlotCursor++ % answerSlots.length])
          : cleanedOptions;

      return {
        type: cardType,
        title: sanitizeText(c?.title || `Carta ${idx + 1}`, 45),
        description: sanitizeText(c?.description || 'Ação da carta do jogo.', 200),
        options: finalOptions,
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

    // 5. Escolher e baixar a imagem de capa do banco (falhas nunca impedem a geração)
    let coverImage: string | null = null;
    let imageCredit: ImageCredit | null = null;
    const chosenImage = selectBankImage(
      imageBank,
      `${trimmedInput} ${title}`,
      bncc && !bncc.verificar ? bncc.code : null,
      extractGradeNumber(safeLearningLevel)
    );
    if (chosenImage) {
      const candidates = [chosenImage.thumbUrl, chosenImage.imageUrl].filter(
        (u): u is string => typeof u === 'string' && u.length > 0
      );
      for (const url of candidates) {
        coverImage = await downloadImageAsDataUrl(url);
        if (coverImage) break;
      }
      if (coverImage) {
        imageCredit = {
          id: chosenImage.id,
          title: chosenImage.title,
          author: chosenImage.author,
          license: chosenImage.license,
          source: chosenImage.source,
          sourceUrl: chosenImage.sourceUrl,
        };
      }
      console.log(
        `[api/generate-game] imagem ${chosenImage.id} (${chosenImage.title}) ${coverImage ? 'baixada' : 'falhou no download'}`
      );
    } else {
      console.log('[api/generate-game] nenhuma imagem do banco combinou com o tema');
    }

    return res.status(200).json({
      title,
      description,
      themeColors,
      bncc,
      rules,
      board: normalizedBoard,
      cards: normalizedCards,
      ...(coverImage && imageCredit ? { coverImage, imageCredit } : {}),
    });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    console.warn(`[api/generate-game] Falha (${parsed.status}): ${parsed.message}`);
    return res.status(parsed.status).json({ error: parsed.message });
  }
}
