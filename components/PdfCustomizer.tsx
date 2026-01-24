
import React, { useState, useEffect, useRef } from 'react';
import type { GameData, PdfSettings } from '../types';
import { generatePdf } from '../services/pdfService';

interface PdfCustomizerProps {
  gameData: GameData;
}

const PdfCustomizer: React.FC<PdfCustomizerProps> = ({ gameData }) => {
  const [settings, setSettings] = useState<PdfSettings>({
    layout: 'snake',
    cardStyle: 'fantasy',
    cardFontSize: 'medium',
    textureOpacity: 0.25,
    uppercaseText: false,
    colors: {
      primary: gameData.themeColors?.[0] || '#000000',
      secondary: gameData.themeColors?.[1] || '#2DD4BF',
      background: gameData.themeColors?.[2] || '#F3F4F6',
      cardBackground: '#FFFFFF',
    }
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  
  const [previewMode, setPreviewMode] = useState<'board' | 'card'>('board');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bgTextureImage, setBgTextureImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
      if (gameData.boardTexture) {
          const img = new Image();
          img.src = gameData.boardTexture;
          img.onload = () => setBgTextureImage(img);
      }
  }, [gameData.boardTexture]);

  useEffect(() => {
    if (previewMode !== 'board') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = settings.colors.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (bgTextureImage) {
        ctx.save();
        ctx.globalAlpha = settings.textureOpacity;
        ctx.drawImage(bgTextureImage, 0, 0, canvas.width, canvas.height);
        ctx.restore();
    }

    ctx.strokeStyle = settings.colors.primary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, canvas.width - 20, canvas.height - 20, 10);
    ctx.stroke();

    const cols = 4; 
    const marginX = 30; 
    const marginY = 20; 
    const width = canvas.width - marginX * 2;
    const height = canvas.height - marginY * 2;
    const cellW = width / cols;
    const cellH = height / 5; 

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();

    for (let i = 0; i < 15; i++) { 
        let row = Math.floor(i / cols);
        let col = i % cols;
        if (settings.layout === 'snake' && row % 2 !== 0) col = cols - 1 - col;
        
        const x = marginX + col * cellW + cellW/2;
        const y = marginY + row * cellH + cellH/2;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);

        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 ? '#10B981' : settings.colors.primary;
        ctx.fill();
        ctx.moveTo(x, y);
    }

  }, [settings, gameData, previewMode, bgTextureImage]);

  const handleDownload = async () => {
    setIsGenerating(true);
    setProgress(0);
    try {
      await generatePdf(gameData, settings, (percent, msg) => {
          setProgress(percent);
          setProgressMessage(msg);
      });
    } catch (error) {
      alert("Erro ao gerar PDF.");
    } finally {
      setTimeout(() => setIsGenerating(false), 1000);
    }
  };

  const renderCardPreview = () => {
    const demoCard = gameData.cards.find(c => c.options && c.options.length > 0) || 
                     { title: "Desafio Exemplo", type: "Desafio", description: "Quantos planetas existem no sistema solar?", answer: "8", options: ["7 planetas", "8 planetas", "9 planetas"] };
    
    const fontSizes = { small: 'text-[10px]', medium: 'text-xs', large: 'text-sm' };
    const descSize = fontSizes[settings.cardFontSize];
    
    const formatText = (text: string | undefined) => {
        if (!text) return '';
        return settings.uppercaseText ? text.toUpperCase() : text;
    };

    return (
        <div className="flex items-center justify-center h-full bg-gray-100 p-8">
            <div 
                style={{ backgroundColor: settings.colors.cardBackground, width: '180px', height: '260px', borderRadius: '8px', border: '1px solid #ddd' }} 
                className="flex flex-col p-2 shadow-xl"
            >
                <div style={{ border: `2px solid ${settings.colors.primary}`, borderRadius: '6px', height: '100%' }} className="flex flex-col p-2">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-[9px] font-bold uppercase" style={{color: settings.colors.primary}}>{demoCard.type}</span>
                        <span className="text-xl">❓</span>
                    </div>

                    <h4 className="font-bold text-xs text-center mb-2" style={{color: '#000'}}>{formatText(demoCard.title)}</h4>

                    <div className="flex-grow flex flex-col justify-center">
                        <p className={`${descSize} leading-tight text-center mb-3`} style={{ color: '#333' }}>
                            {formatText(demoCard.description)}
                        </p>
                        
                        {demoCard.options && demoCard.options.length > 0 && (
                            <div className="space-y-1 bg-gray-50 p-1.5 rounded border border-gray-100">
                                {demoCard.options.slice(0, 3).map((opt, i) => (
                                    <div key={i} className="flex items-start">
                                        <span className="text-[8px] font-bold mr-1 text-gray-500">{String.fromCharCode(97 + i)})</span>
                                        <span className="text-[8px] text-gray-700 leading-none">{formatText(opt)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {demoCard.answer && (
                        <div className="mt-2 pt-1 border-t border-gray-100">
                            <span className="block text-[8px] font-bold text-gray-400 text-center">
                                RESPOSTA: {formatText(demoCard.answer)}
                            </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="bg-gray-800 p-6 rounded-xl border border-gray-700 h-fit">
        <h3 className="text-2xl font-bold text-white mb-6 font-serif">Ajustes de Impressão</h3>
        
        <div className="space-y-6">
            <div className="p-4 bg-gray-900/50 rounded-lg">
                <label className="block text-xs font-bold text-gray-400 uppercase mb-3">Cores do Tema</label>
                <div className="flex gap-4">
                    <div className="flex-1">
                        <input type="color" value={settings.colors.primary} onChange={(e) => setSettings({...settings, colors: {...settings.colors, primary: e.target.value}})} className="w-full h-8 rounded cursor-pointer" />
                        <span className="text-[10px] text-center block mt-1">Bordas</span>
                    </div>
                    <div className="flex-1">
                        <input type="color" value={settings.colors.background} onChange={(e) => setSettings({...settings, colors: {...settings.colors, background: e.target.value}})} className="w-full h-8 rounded cursor-pointer" />
                        <span className="text-[10px] text-center block mt-1">Fundo</span>
                    </div>
                </div>
            </div>

            <div>
                 <label className="block text-sm font-bold text-teal-400 mb-2">Estilo das Cartas</label>
                 <select value={settings.cardFontSize} onChange={(e) => setSettings({...settings, cardFontSize: e.target.value as any})} className="w-full bg-gray-900 text-white border border-gray-600 rounded-lg p-2 text-sm">
                     <option value="small">Fonte Pequena</option>
                     <option value="medium">Fonte Média (Ideal)</option>
                     <option value="large">Fonte Grande</option>
                 </select>
            </div>

            <div className="flex items-center bg-gray-900 p-3 rounded-lg border border-gray-700">
                <input id="upcase" type="checkbox" checked={settings.uppercaseText} onChange={(e) => setSettings({...settings, uppercaseText: e.target.checked})} className="w-4 h-4 text-teal-600 rounded cursor-pointer" />
                <label htmlFor="upcase" className="ml-3 text-sm text-gray-300 font-medium cursor-pointer">Texto em MAIÚSCULAS</label>
            </div>
        </div>

        {isGenerating ? (
            <div className="mt-8 p-4 bg-gray-700 rounded-lg">
                <div className="flex justify-between mb-2">
                    <span className="text-xs font-bold text-teal-300">Criando PDF...</span>
                    <span className="text-xs text-white">{progress}%</span>
                </div>
                <div className="w-full bg-gray-900 h-2 rounded-full overflow-hidden">
                    <div className="bg-teal-500 h-full transition-all" style={{ width: `${progress}%` }}></div>
                </div>
                <p className="text-[10px] text-gray-400 mt-2 text-center">{progressMessage}</p>
            </div>
        ) : (
            <button onClick={handleDownload} className="w-full mt-8 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-lg shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                GERAR PDF PARA IMPRIMIR
            </button>
        )}
      </div>

      <div className="flex flex-col h-[500px]">
          <div className="flex gap-2">
              <button onClick={() => setPreviewMode('board')} className={`px-4 py-2 text-xs font-bold rounded-t-lg ${previewMode === 'board' ? 'bg-white text-gray-900' : 'bg-gray-700 text-gray-400'}`}>Tabuleiro</button>
              <button onClick={() => setPreviewMode('card')} className={`px-4 py-2 text-xs font-bold rounded-t-lg ${previewMode === 'card' ? 'bg-white text-gray-900' : 'bg-gray-700 text-gray-400'}`}>Carta (3 Opções)</button>
          </div>
          <div className="flex-grow bg-white rounded-b-xl rounded-tr-xl border-4 border-gray-700 overflow-hidden">
             {previewMode === 'board' ? (
                 <div className="h-full flex items-center justify-center p-4">
                     <canvas ref={canvasRef} width={400} height={400} className="max-w-full h-auto shadow-inner" />
                 </div>
             ) : renderCardPreview()}
          </div>
      </div>
    </div>
  );
};

export default PdfCustomizer;
