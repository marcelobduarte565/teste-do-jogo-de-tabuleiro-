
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
  answer?: string;
  options?: string[]; // Opções de múltipla escolha
}

export interface AestheticReference {
  styleName: string;
  description: string;
  colorPalette: string[];
  searchQuery: string;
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
}

export interface GameData {
  title: string;
  description: string;
  board: BoardSpace[];
  cards: GameCard[];
  rules: string;
  themeColors?: string[]; 
  assets?: GameAssets;
  bncc?: BNCCData;
  coverImage?: string; // Base64 image string
  boardTexture?: string; // Base64 background pattern
  aesthetic?: {
    suggestions: string;
    sources: GroundingMetadata[];
  };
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