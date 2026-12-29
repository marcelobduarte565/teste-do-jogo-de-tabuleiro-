export interface BoardSpace {
  id: number;
  type: 'start' | 'finish' | 'bonus' | 'penalty' | 'challenge' | 'empty';
  title: string;
  description: string;
}

export interface GameCard {
  type: string;
  title: string;
  description: string;
  answer?: string | null;
  options?: string[]; // Opções de múltipla escolha
  revisar?: boolean;
}

export interface GroundingMetadata {
  uri: string;
  title: string;
}

export interface GameAssets {
  normalSpaceIcon?: string;
  specialSpaceIcon?: string;
  cardImages?: Record<string, string>;
}

export interface BNCCData {
  code: string;
  description: string;
  verificar?: boolean;
}

export interface ImageCredit {
  id: string;
  title: string;
  author: string;
  license: string;
  source: string;
  sourceUrl: string;
}

export interface GameData {
  title: string;
  description: string;
  board: BoardSpace[];
  cards: GameCard[];
  rules: string;
  themeColors?: string[];
  assets?: GameAssets;
  bncc?: BNCCData | null;
  coverImage?: string;
  imageCredit?: ImageCredit;
  boardTexture?: string;
}

export interface PdfSettings {
  layout: 'snake' | 'grid' | 'spiral';
  cardStyle: 'fantasy' | 'modern' | 'minimal';
  cardFontSize: 'small' | 'medium' | 'large';
  textureOpacity: number;
  uppercaseText: boolean;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    cardBackground: string;
  };
}

export type PdfProgressCallback = (percentage: number, message: string) => void;
