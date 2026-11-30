
import React, { useState } from 'react';

interface GameInputProps {
  userInput: string;
  setUserInput: (value: string) => void;
  onGenerate: (spaces: number, cards: number, learningLevel: string) => void;
  isLoading: boolean;
}

const exampleThemes = [
  "Jornada da Sustentabilidade e Reciclagem",
  "Sistema Solar e os Planetas",
  "Aventura da Matemática com Operações Básicas",
  "Viagem pelo Brasil e seus Biomas",
  "A História do Brasil Colonial"
];

const GameInput: React.FC<GameInputProps> = ({ userInput, setUserInput, onGenerate, isLoading }) => {
  const [numSpaces, setNumSpaces] = useState<number>(20);
  const [numCards, setNumCards] = useState<number>(12);
  
  // Estados para Nível de Aprendizagem (Série/Ano)
  const [schoolGrade, setSchoolGrade] = useState<string>('Ensino Fundamental I - 3º Ano');

  const schoolOptions = [
    "Educação Infantil (4-5 anos)",
    "Ensino Fundamental I - 1º Ano",
    "Ensino Fundamental I - 2º Ano",
    "Ensino Fundamental I - 3º Ano",
    "Ensino Fundamental I - 4º Ano",
    "Ensino Fundamental I - 5º Ano",
    "Ensino Fundamental II - 6º Ano",
    "Ensino Fundamental II - 7º Ano",
    "Ensino Fundamental II - 8º Ano",
    "Ensino Fundamental II - 9º Ano",
    "Ensino Médio - 1º Ano",
    "Ensino Médio - 2º Ano",
    "Ensino Médio - 3º Ano",
    "Livre / Geral"
  ];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        onGenerate(numSpaces, numCards, schoolGrade);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto animate-fade-in">
      {/* Container Principal do Formulário */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-sm p-5 sm:p-7 flex flex-col gap-6">
        
        {/* Controles de Configuração (Sliders + Série) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Sliders de Tamanho */}
          <div className="flex flex-col gap-3">
            <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-200">
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🗺️</span> Tamanho do Tabuleiro
                </label>
                <span className="text-xs font-bold text-stone-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-200">
                  {numSpaces} Casas
                </span>
              </div>
              <input 
                type="range" 
                min="10" 
                max="40" 
                step="1"
                value={numSpaces}
                onChange={(e) => setNumSpaces(parseInt(e.target.value))}
                className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-teal-600"
              />
            </div>

            <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-200">
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🎴</span> Qtd. de Cartas
                </label>
                <span className="text-xs font-bold text-stone-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-200">
                  {numCards} Cartas
                </span>
              </div>
              <input 
                type="range" 
                min="6" 
                max="24" 
                step="1"
                value={numCards}
                onChange={(e) => setNumCards(parseInt(e.target.value))}
                className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
            </div>
          </div>

          {/* Configuração de Nível de Aprendizagem */}
          <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-200 flex flex-col justify-between gap-2">
            <div>
              <label className="text-xs font-bold text-stone-700 uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                <span>🎓</span> Série / Ano Escolar
              </label>
              <select 
                value={schoolGrade} 
                onChange={(e) => setSchoolGrade(e.target.value)}
                className="w-full bg-white text-stone-800 text-sm font-medium border border-stone-300 rounded-lg p-2.5 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none shadow-sm transition-all"
              >
                {schoolOptions.map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div className="bg-amber-50/80 p-2.5 rounded-lg border border-amber-200/80">
              <p className="text-xs text-amber-900 leading-snug">
                💡 A IA alinhará os desafios com os objetivos da <strong>BNCC</strong> indicados para este nível pedagógico.
              </p>
            </div>
          </div>

        </div>

        {/* Área de Texto / Prompt do Tema */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-bold text-stone-800 flex items-center justify-between">
            <span>Qual é o tema da sua aula ou atividade?</span>
            <span className="text-xs text-stone-500 font-normal">Pressione Ctrl+Enter para gerar</span>
          </label>
          <div className="relative">
            <textarea
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={300}
              placeholder="Ex: Uma expedição sobre a Floresta Amazônica, fauna, flora e preservação ambiental..."
              className="w-full h-32 p-4 pr-32 bg-stone-50 border-2 border-stone-200 rounded-xl text-stone-800 placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-all resize-none text-base sm:text-lg leading-relaxed shadow-inner"
              disabled={isLoading}
            />
            <button
              onClick={() => onGenerate(numSpaces, numCards, schoolGrade)}
              disabled={isLoading || !userInput.trim()}
              className="absolute top-1/2 right-3 -translate-y-1/2 bg-teal-600 hover:bg-teal-700 text-white font-bold py-3 px-6 rounded-xl disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed transition-all duration-200 shadow-md hover:shadow-lg transform active:scale-95 disabled:scale-100 flex items-center gap-2"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Gerando...</span>
                </>
              ) : (
                <>
                  <span>Gerar Jogo</span>
                  <span className="text-lg">✨</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sugestões Rápidas / Exemplos de Temas */}
        <div>
          <p className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">
            Ou escolha uma ideia de tema para começar:
          </p>
          <div className="flex flex-wrap gap-2">
            {exampleThemes.map((theme, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setUserInput(theme)}
                className="bg-amber-100/70 hover:bg-amber-200/80 text-amber-900 border border-amber-200/80 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all hover:scale-[1.02] text-left shadow-2xs active:scale-95"
              >
                💡 {theme}
              </button>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default GameInput;
