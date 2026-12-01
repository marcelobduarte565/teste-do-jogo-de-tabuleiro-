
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
  const [previewCardIndex, setPreviewCardIndex] = useState<number>(0);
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
        if (gameData.boardTexture?.startsWith('data:image/svg')) {
            const pattern = ctx.createPattern(bgTextureImage, 'repeat');
            if (pattern) {
                ctx.fillStyle = pattern;
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            } else {
                ctx.drawImage(bgTextureImage, 0, 0, canvas.width, canvas.height);
            }
        } else {
            ctx.drawImage(bgTextureImage, 0, 0, canvas.width, canvas.height);
        }
        ctx.restore();
    }

    // Moldura do Tabuleiro
    ctx.strokeStyle = settings.colors.primary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 8);
    ctx.stroke();

    const boardSpaces = gameData.board.slice(0, 15);
    const totalPreviewSpaces = boardSpaces.length;
    const cols = 5;
    const rows = 3;
    const marginX = 24; 
    const marginY = 24; 
    const width = canvas.width - marginX * 2;
    const height = canvas.height - marginY * 2;
    const cellW = width / cols;
    const cellH = height / rows;

    const positions: Array<{ x: number; y: number; data: any; id: number }> = [];

    for (let i = 0; i < totalPreviewSpaces; i++) {
        const row = Math.floor(i / cols);
        let col = i % cols;
        if (settings.layout === 'snake' && row % 2 !== 0) col = cols - 1 - col;
        
        const x = marginX + col * cellW + cellW / 2;
        const y = marginY + row * cellH + cellH / 2;
        positions.push({ x, y, data: boardSpaces[i], id: boardSpaces[i]?.id || i + 1 });
    }

    // 1. Traçado do Percurso (Tom mais forte e visível)
    if (positions.length > 1) {
        // Linha grossa e escura
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < positions.length; i++) {
            if (i === 0) ctx.moveTo(positions[i].x, positions[i].y);
            else ctx.lineTo(positions[i].x, positions[i].y);
        }
        ctx.stroke();

        // Listra central contrastante
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Setas direcionais
        for (let i = 0; i < positions.length - 1; i++) {
            const p1 = positions[i];
            const p2 = positions[i + 1];
            const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            const arrowSize = 6;

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.moveTo(midX + arrowSize * Math.cos(angle), midY + arrowSize * Math.sin(angle));
            ctx.lineTo(midX - arrowSize * Math.cos(angle - Math.PI / 5), midY - arrowSize * Math.sin(angle - Math.PI / 5));
            ctx.lineTo(midX - arrowSize * Math.cos(angle + Math.PI / 5), midY - arrowSize * Math.sin(angle + Math.PI / 5));
            ctx.closePath();
            ctx.fill();
        }
    }

    // 2. Desenhar as casas em Formato Quadrado com textos ajustados e espaçamento amplo
    const sqW = Math.min(cellW - 24, 62);
    const sqH = Math.min(cellH - 18, 54);
    const halfW = sqW / 2;
    const halfH = sqH / 2;

    for (let i = 0; i < positions.length; i++) {
        const pos = positions[i];
        const sqX = pos.x - halfW;
        const sqY = pos.y - halfH;
        const type = pos.data?.type || 'empty';

        let color = '#64748B';
        let typeName = 'Livre';
        if (type === 'start') { color = '#059669'; typeName = 'Início'; }
        else if (type === 'finish') { color = '#D97706'; typeName = 'Chegada'; }
        else if (type === 'bonus') { color = '#10B981'; typeName = 'Bônus'; }
        else if (type === 'penalty') { color = '#E11D48'; typeName = 'Revés'; }
        else if (type === 'challenge') { color = '#0284C7'; typeName = 'Desafio'; }

        // Fundo do Quadrado
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(sqX, sqY, sqW, sqH, 5);
        ctx.fill();
        ctx.stroke();

        // Cabeçalho da Casa
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(sqX + 1, sqY + 1, sqW - 2, 12, [4, 4, 0, 0]);
        ctx.fill();

        // Número da Casa
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`#${pos.id}`, sqX + 3.5, sqY + 9.5);

        // Tipo
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(typeName, sqX + sqW - 3.5, sqY + 9.5);

        // Título da Casa
        ctx.fillStyle = '#1E293B';
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'center';
        const rawTitle = pos.data?.title || `Casa ${pos.id}`;
        const title = rawTitle.length > 13 ? rawTitle.substring(0, 12) + '…' : rawTitle;
        ctx.fillText(title, pos.x, sqY + 24);

        // Descrição curta
        ctx.fillStyle = '#64748B';
        ctx.font = '6.5px sans-serif';
        const rawDesc = pos.data?.description || '';
        const desc = rawDesc.length > 15 ? rawDesc.substring(0, 14) + '…' : rawDesc;
        ctx.fillText(desc, pos.x, sqY + 36);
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
    const totalCards = gameData.cards?.length || 0;
    const activeIndex = Math.min(previewCardIndex, Math.max(0, totalCards - 1));
    const currentCard = gameData.cards?.[activeIndex] || {
      title: "Desafio Exemplo",
      type: "Desafio",
      description: "Quantos planetas existem no sistema solar?",
      answer: "8",
      options: ["7 planetas", "8 planetas", "9 planetas"]
    };
    
    const fontSizes = { small: 'text-[10px]', medium: 'text-xs', large: 'text-sm' };
    const descSize = fontSizes[settings.cardFontSize];
    
    const formatText = (text: string | undefined) => {
        if (!text) return '';
        return settings.uppercaseText ? text.toUpperCase() : text;
    };

    const t = (currentCard.type || '').toLowerCase();
    let cardAccentColor = settings.colors.primary;
    let cardIcon = '❓';
    if (t.includes('revés') || t.includes('reves') || t.includes('azar') || t.includes('penalidade')) {
      cardAccentColor = '#E11D48';
      cardIcon = '⚠️';
    } else if (t.includes('bônus') || t.includes('bonus') || t.includes('sorte') || t.includes('recompensa')) {
      cardAccentColor = '#059669';
      cardIcon = '🍀';
    } else if (t.includes('desafio') || t.includes('pergunta') || t.includes('quiz')) {
      cardAccentColor = '#0284C7';
      cardIcon = '❓';
    }

    return (
        <div className="flex flex-col items-center justify-between h-full bg-stone-100/70 p-4 sm:p-6">
            {/* Header de Navegação entre cartas */}
            <div className="w-full flex items-center justify-between gap-2 mb-3 bg-white px-3 py-2 rounded-xl border border-stone-200 shadow-xs">
                <button
                    onClick={() => setPreviewCardIndex((prev) => (prev > 0 ? prev - 1 : totalCards - 1))}
                    disabled={totalCards <= 1}
                    className="px-2.5 py-1 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 disabled:opacity-40 rounded-lg transition-colors"
                >
                    ← Anterior
                </button>
                <span className="text-xs font-bold text-stone-800">
                    Carta {totalCards > 0 ? activeIndex + 1 : 1} de {totalCards || 1}
                </span>
                <button
                    onClick={() => setPreviewCardIndex((prev) => (prev < totalCards - 1 ? prev + 1 : 0))}
                    disabled={totalCards <= 1}
                    className="px-2.5 py-1 text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 disabled:opacity-40 rounded-lg transition-colors"
                >
                    Próxima →
                </button>
            </div>

            {/* Visual da Carta */}
            <div 
                style={{ backgroundColor: settings.colors.cardBackground, width: '200px', minHeight: '270px', borderRadius: '10px', border: '1px solid #ddd' }} 
                className="flex flex-col p-2.5 shadow-md my-auto"
            >
                <div style={{ borderColor: cardAccentColor, borderWidth: '2px', borderStyle: 'solid', borderRadius: '8px' }} className="flex flex-col p-2.5 h-full">
                    <div className="flex justify-between items-center mb-1.5 pb-1 border-b border-stone-100">
                        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: cardAccentColor }}>
                          {currentCard.type || 'CARTA'}
                        </span>
                        <span className="text-sm">{cardIcon}</span>
                    </div>

                    <h4 className="font-bold text-xs text-center mb-2 text-stone-900 leading-tight">
                      {formatText(currentCard.title)}
                    </h4>

                    <div className="flex-grow flex flex-col justify-center my-1">
                        <p className={`${descSize} leading-snug text-center mb-2 text-stone-700`}>
                            {formatText(currentCard.description)}
                        </p>
                        
                        {currentCard.options && currentCard.options.length > 0 && (
                            <div className="space-y-1 bg-stone-50 p-2 rounded-lg border border-stone-200/80">
                                {currentCard.options.slice(0, 4).map((opt, i) => {
                                    const cleanOpt = opt.replace(/^(?:\([A-Da-d0-9]\)|\[[A-Da-d0-9]\]|[A-Da-d0-9][\)\.\:\]]|[A-Da-d0-9]\s*-\s+)\s*/, '').trim();
                                    return (
                                        <div key={i} className="flex items-start text-left">
                                            <span className="text-[9px] font-bold mr-1 text-stone-500">{String.fromCharCode(65 + i)})</span>
                                            <span className="text-[9px] text-stone-800 leading-tight">{formatText(cleanOpt)}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Resposta / Gabarito Normal */}
                    {(() => {
                        const effectiveAns = typeof currentCard.answer === 'string' ? currentCard.answer.trim() : '';
                        if (!effectiveAns) return null;
                        return (
                            <div className="mt-2 p-1.5 rounded-md bg-stone-100/90 border border-stone-200 text-center">
                                <span className="block text-[8px] font-bold text-stone-500 uppercase tracking-wide">
                                    Gabarito / Resposta
                                </span>
                                <span className="block text-[10px] font-bold text-stone-900 mt-0.5 leading-tight">
                                    {formatText(effectiveAns)}
                                </span>
                            </div>
                        );
                    })()}
                </div>
            </div>

            <p className="text-[11px] font-semibold text-stone-500 mt-2">
              Todas as {totalCards} cartas serão formatadas e impressas no PDF.
            </p>
        </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs h-fit">
        <h3 className="text-xl sm:text-2xl font-extrabold text-stone-800 mb-6 font-title">Ajustes de Impressão</h3>
        
        <div className="space-y-6">
            <div className="p-4 bg-stone-50 rounded-xl border border-stone-200">
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-3">Cores do Tema no PDF</label>
                <div className="flex gap-4">
                    <div className="flex-1">
                        <input type="color" value={settings.colors.primary} onChange={(e) => setSettings({...settings, colors: {...settings.colors, primary: e.target.value}})} className="w-full h-9 rounded-lg cursor-pointer border border-stone-300" />
                        <span className="text-[10px] font-bold text-stone-600 text-center block mt-1">Bordas</span>
                    </div>
                    <div className="flex-1">
                        <input type="color" value={settings.colors.background} onChange={(e) => setSettings({...settings, colors: {...settings.colors, background: e.target.value}})} className="w-full h-9 rounded-lg cursor-pointer border border-stone-300" />
                        <span className="text-[10px] font-bold text-stone-600 text-center block mt-1">Fundo</span>
                    </div>
                </div>
            </div>

            <div>
                 <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-2">Tamanho da Fonte das Cartas</label>
                 <select value={settings.cardFontSize} onChange={(e) => setSettings({...settings, cardFontSize: e.target.value as any})} className="w-full bg-stone-50 text-stone-800 font-medium border border-stone-200 rounded-xl p-2.5 text-sm focus:outline-none focus:border-teal-500">
                     <option value="small">Fonte Pequena</option>
                     <option value="medium">Fonte Média (Ideal)</option>
                     <option value="large">Fonte Grande</option>
                 </select>
            </div>

            <div className="flex items-center bg-stone-50 p-3.5 rounded-xl border border-stone-200">
                <input id="upcase" type="checkbox" checked={settings.uppercaseText} onChange={(e) => setSettings({...settings, uppercaseText: e.target.checked})} className="w-4 h-4 text-teal-600 rounded cursor-pointer accent-teal-600" />
                <label htmlFor="upcase" className="ml-3 text-sm text-stone-700 font-bold cursor-pointer">Texto em MAIÚSCULAS</label>
            </div>
        </div>

        {isGenerating ? (
            <div className="mt-8 p-4 bg-stone-50 border border-stone-200 rounded-xl">
                <div className="flex justify-between mb-2">
                    <span className="text-xs font-bold text-teal-700">Criando PDF pedagógico...</span>
                    <span className="text-xs font-bold text-stone-800">{progress}%</span>
                </div>
                <div className="w-full bg-stone-200 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-teal-600 h-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
                </div>
                <p className="text-[11px] text-stone-500 mt-2 text-center font-medium">{progressMessage}</p>
            </div>
        ) : (
            <button onClick={handleDownload} className="w-full mt-8 py-3.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow-md flex items-center justify-center gap-2 transition-transform active:scale-95 text-sm uppercase tracking-wider">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                GERAR PDF PARA IMPRIMIR
            </button>
        )}
      </div>

      <div className="flex flex-col h-[500px]">
          <div className="flex gap-2">
              <button onClick={() => setPreviewMode('board')} className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-colors ${previewMode === 'board' ? 'bg-white text-stone-900 border-t border-x border-stone-200' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>Tabuleiro</button>
              <button onClick={() => setPreviewMode('card')} className={`px-4 py-2 text-xs font-bold rounded-t-xl transition-colors ${previewMode === 'card' ? 'bg-white text-stone-900 border-t border-x border-stone-200' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>Carta (Prévia)</button>
          </div>
          <div className="flex-grow bg-stone-50 rounded-b-2xl rounded-tr-2xl border-2 border-stone-200 overflow-hidden shadow-2xs">
             {previewMode === 'board' ? (
                 <div className="h-full flex items-center justify-center p-3">
                     <canvas ref={canvasRef} width={540} height={380} className="w-full max-w-full h-auto aspect-[54/38] shadow-sm rounded-xl border border-stone-200 bg-white object-contain" />
                 </div>
             ) : renderCardPreview()}
          </div>
      </div>
    </div>
  );
};

export default PdfCustomizer;
