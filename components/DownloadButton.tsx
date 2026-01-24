import React, { useState } from 'react';
import type { GameData } from '../types';
import { generatePdf } from '../services/pdfService';

interface DownloadButtonProps {
  gameData: GameData;
}

const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
);

const DownloadButton: React.FC<DownloadButtonProps> = ({ gameData }) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const handleDownload = () => {
    setIsGenerating(true);
    try {
      generatePdf(gameData);
    } catch (error) {
      console.error("Falha ao gerar o PDF:", error);
      alert("Ocorreu um erro ao gerar o PDF.");
    } finally {
      // Pequeno atraso para o usuário perceber a mudança de estado
      setTimeout(() => setIsGenerating(false), 500);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={isGenerating}
      className="flex items-center justify-center bg-purple-600 text-white font-bold py-2 px-6 rounded-lg hover:bg-purple-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 disabled:scale-100"
    >
      <DownloadIcon />
      {isGenerating ? 'Gerando...' : 'Baixar PDF'}
    </button>
  );
};

export default DownloadButton;
