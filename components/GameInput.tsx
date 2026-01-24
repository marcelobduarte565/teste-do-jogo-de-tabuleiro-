
import React, { useState } from 'react';

interface GameInputProps {
  userInput: string;
  setUserInput: (value: string) => void;
  onGenerate: (spaces: number, cards: number, learningLevel: string) => void;
  isLoading: boolean;
}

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
      {/* Controles de Configuração */}
      <div className="flex flex-col md:flex-row gap-4 mb-4 px-1">
         {/* Sliders de Tamanho */}
         <div className="flex flex-col gap-2 flex-1">
             <div className="bg-gray-800/80 p-3 rounded-lg border border-gray-700">
                <div className="flex justify-between mb-1">
                    <label className="text-xs font-bold text-teal-400 uppercase">Tamanho do Tabuleiro</label>
                    <span className="text-xs text-white font-mono bg-gray-700 px-2 rounded">{numSpaces} Casas</span>
                </div>
                <input 
                    type="range" 
                    min="10" 
                    max="40" 
                    step="1"
                    value={numSpaces}
                    onChange={(e) => setNumSpaces(parseInt(e.target.value))}
                    className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-teal-500"
                />
             </div>

             <div className="bg-gray-800/80 p-3 rounded-lg border border-gray-700">
                <div className="flex justify-between mb-1">
                    <label className="text-xs font-bold text-purple-400 uppercase">Qtd. de Cartas</label>
                    <span className="text-xs text-white font-mono bg-gray-700 px-2 rounded">{numCards} Cartas</span>
                </div>
                <input 
                    type="range" 
                    min="6" 
                    max="24" 
                    step="1"
                    value={numCards}
                    onChange={(e) => setNumCards(parseInt(e.target.value))}
                    className="w-full h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-purple-500"
                />
             </div>
         </div>

         {/* Configuração de Nível de Aprendizagem */}
         <div className="flex-1 bg-gray-800/80 p-3 rounded-lg border border-gray-700 flex flex-col justify-between">
            <div>
                <label className="text-xs font-bold text-blue-400 uppercase mb-2 block">Série / Ano Escolar</label>
                <select 
                    value={schoolGrade} 
                    onChange={(e) => setSchoolGrade(e.target.value)}
                    className="w-full bg-gray-900 text-gray-200 text-sm border border-gray-600 rounded p-2 mb-2 focus:ring-1 focus:ring-blue-500 outline-none"
                >
                    {schoolOptions.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                    ))}
                </select>
            </div>
            <div className="bg-blue-900/20 p-2 rounded border border-blue-900/50">
                <p className="text-[10px] text-blue-200 italic leading-tight">
                    A IA buscará a habilidade da <strong>BNCC</strong> mais adequada para esta série baseada no tema escolhido.
                </p>
            </div>
         </div>
      </div>

      {/* Área de Texto */}
      <div className="relative shadow-2xl">
        <textarea
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ex: Uma jornada matemática na floresta, aprendendo adição e subtração..."
          className="w-full h-32 p-4 pr-32 bg-gray-800 border-2 border-gray-700 rounded-lg text-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-all resize-none text-lg"
          disabled={isLoading}
        />
        <button
          onClick={() => onGenerate(numSpaces, numCards, schoolGrade)}
          disabled={isLoading || !userInput}
          className="absolute top-1/2 right-4 -translate-y-1/2 bg-teal-600 text-white font-bold py-2 px-6 rounded-lg hover:bg-teal-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 disabled:scale-100 shadow-lg"
        >
          {isLoading ? 'Gerando...' : 'Gerar'}
        </button>
      </div>
      <p className="text-xs text-gray-500 text-center mt-2">Dica: Use Ctrl+Enter ou Cmd+Enter para gerar rapidamente.</p>
    </div>
  );
};

export default GameInput;
