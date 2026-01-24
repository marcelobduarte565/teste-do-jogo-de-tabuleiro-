
import { jsPDF } from 'jspdf';
import type { GameData, PdfSettings, PdfProgressCallback } from '../types';

const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) } : { r: 0, g: 0, b: 0 };
};

const formatText = (text: string | undefined, uppercase: boolean) => {
    if (!text) return "";
    return uppercase ? text.toUpperCase() : text;
};

const drawSymbol = (doc: jsPDF, type: string, x: number, y: number, size: number, colorHex: string) => {
    const rgb = hexToRgb(colorHex);
    doc.setFillColor(rgb.r, rgb.g, rgb.b);
    doc.setTextColor(rgb.r, rgb.g, rgb.b);
    doc.setDrawColor(rgb.r, rgb.g, rgb.b);
    
    const t = type.toLowerCase();
    
    if (t.includes('revés') || t.includes('azar') || t.includes('erro') || t.includes('perigo') || t.includes('penalidade')) {
        const r = size / 2;
        const h = size * 0.866;
        doc.triangle(x, y - (h/2), x - r, y + (h/2), x + r, y + (h/2), 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(size);
        doc.text('!', x, y + (size/3), { align: 'center', baseline: 'middle' });
    } 
    else if (t.includes('bônus') || t.includes('sorte') || t.includes('recompensa')) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(size * 3); 
        doc.text('*', x, y + (size * 0.9), { align: 'center', baseline: 'middle' });
    }
    else if (t.includes('desafio') || t.includes('pergunta') || t.includes('quiz')) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(size * 1.5);
        doc.text('?', x, y + (size * 0.2), { align: 'center', baseline: 'middle' });
    }
    else if (t.includes('evento') || t.includes('história') || t.includes('curiosidade')) {
        const w = size * 0.7;
        const h = size;
        doc.rect(x - w/2, y - h/2, w, h, 'F');
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.5);
        const lineW = w * 0.6;
        doc.line(x - lineW/2, y - h/4, x + lineW/2, y - h/4);
        doc.line(x - lineW/2, y, x + lineW/2, y);
        doc.line(x - lineW/2, y + h/4, x + lineW/2, y + h/4);
    }
    else {
        const r = size / 2;
        doc.circle(x, y, r, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(size);
        doc.setFont('helvetica', 'bold');
        const initial = t.charAt(0).toUpperCase();
        doc.text(initial, x, y + 1, { align: 'center', baseline: 'middle' });
    }
};

const drawDieIcon = (doc: jsPDF, x: number, y: number, size: number) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(50, 50, 50);
    doc.setLineWidth(1);
    const half = size / 2;
    doc.roundedRect(x - half, y - half, size, size, size/5, size/5, 'F');
    doc.setFillColor(50, 50, 50);
    const dotR = size / 10;
    const offset = size / 4;
    doc.circle(x, y, dotR, 'F');
    doc.circle(x - offset, y - offset, dotR, 'F');
    doc.circle(x + offset, y - offset, dotR, 'F');
    doc.circle(x - offset, y + offset, dotR, 'F');
    doc.circle(x + offset, y + offset, dotR, 'F');
};

const addBackgroundTexture = (doc: jsPDF, width: number, height: number, colorHex: string) => {
    const rgb = hexToRgb(colorHex);
    doc.setFillColor(rgb.r, rgb.g, rgb.b);
    doc.rect(0, 0, width, height, 'F');
};

const drawCoverPage = async (doc: jsPDF, gameData: GameData, settings: PdfSettings) => {
    addBackgroundTexture(doc, 210, 297, settings.colors.primary);
    if (gameData.coverImage) {
        try {
            doc.setFillColor(255, 255, 255);
            doc.roundedRect(50, 80, 110, 110, 3, 3, 'F');
            doc.addImage(gameData.coverImage, 'JPEG', 55, 85, 100, 100);
        } catch (e) {
            doc.setFillColor(255, 255, 255);
            doc.circle(105, 130, 60, 'F'); 
            drawDieIcon(doc, 105, 130, 60);
        }
    } else {
        doc.setFillColor(255, 255, 255);
        doc.circle(105, 120, 60, 'F'); 
        drawDieIcon(doc, 105, 120, 60);
    }
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(32);
    doc.setFont('helvetica', 'bold');
    const titleLines = doc.splitTextToSize(gameData.title.toUpperCase(), 180);
    doc.text(titleLines, 105, 40, { align: 'center' });
    doc.setFontSize(14);
    doc.setFont('helvetica', 'normal');
    const descLines = doc.splitTextToSize(gameData.description, 160);
    doc.text(descLines, 105, 210, { align: 'center' });
    if (gameData.bncc) {
        doc.setFontSize(10);
        doc.text(`Habilidade BNCC: ${gameData.bncc.code}`, 105, 280, { align: 'center' });
    }
};

const drawBoardPage = async (doc: jsPDF, gameData: GameData, settings: PdfSettings, onProgress: PdfProgressCallback, startProgress: number, endProgress: number) => {
    const totalSpaces = gameData.board.length;
    const SPACES_PER_PAGE = 15;
    const totalPages = Math.ceil(totalSpaces / SPACES_PER_PAGE);
    const progressPerSpace = (endProgress - startProgress) / totalSpaces;
    let processedSpaces = 0;
    for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
        doc.addPage('a4', 'l');
        addBackgroundTexture(doc, 297, 210, settings.colors.background);
        if (gameData.boardTexture) {
            try {
                // @ts-ignore
                doc.setGState(new doc.GState({ opacity: settings.textureOpacity }));
                doc.addImage(gameData.boardTexture, 'JPEG', 0, 0, 297, 210);
                // @ts-ignore
                doc.setGState(new doc.GState({ opacity: 1.0 }));
            } catch (e) {}
        }
        const primaryRgb = hexToRgb(settings.colors.primary);
        doc.setDrawColor(primaryRgb.r, primaryRgb.g, primaryRgb.b);
        doc.setLineWidth(2);
        doc.roundedRect(10, 10, 277, 190, 5, 5, 'S');
        doc.setFontSize(16);
        doc.setTextColor(0, 0, 0);
        doc.text(`Tabuleiro - Parte ${pageIndex + 1}`, 15, 18);
        const startIdx = pageIndex * SPACES_PER_PAGE;
        const endIdx = Math.min(startIdx + SPACES_PER_PAGE, totalSpaces);
        const nodes = gameData.board.slice(startIdx, endIdx);
        const cols = 5; 
        const rows = 3;
        const marginX = 30; 
        const marginY = 20; 
        const availableW = 297 - (2 * marginX);
        const availableH = 210 - (2 * marginY);
        const colW = availableW / cols;
        const rowH = availableH / rows;
        const positions = nodes.map((node, i) => {
            const relIndex = i;
            const row = Math.floor(relIndex / cols);
            let col = relIndex % cols;
            if (row % 2 !== 0) col = cols - 1 - col;
            return { x: marginX + (col * colW) + (colW/2), y: marginY + (row * rowH) + (rowH/2), data: node };
        });
        
        doc.setDrawColor(255, 255, 255); 
        doc.setLineWidth(12); 
        doc.setLineCap('round');
        doc.setLineJoin('round');
        // @ts-ignore
        doc.setGState(new doc.GState({ opacity: 0.6 }));
        for (let i = 0; i < positions.length - 1; i++) {
            doc.line(positions[i].x, positions[i].y, positions[i+1].x, positions[i+1].y);
        }
        // @ts-ignore
        doc.setGState(new doc.GState({ opacity: 1.0 }));
        for (const pos of positions) {
            const size = 16; 
            let color = '#9CA3AF'; 
            let isActionSpace = true;
            if (pos.data.type === 'start') color = '#34D399';
            else if (pos.data.type === 'finish') color = '#FACC15';
            else if (pos.data.type === 'bonus') color = '#10B981';
            else if (pos.data.type === 'penalty') color = '#EF4444';
            else if (pos.data.type === 'challenge') color = '#3B82F6';
            else if (pos.data.type === 'empty') { color = '#D1D5DB'; isActionSpace = false; }
            const rgb = hexToRgb(color);
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(rgb.r, rgb.g, rgb.b);
            doc.setLineWidth(1.5);
            doc.circle(pos.x, pos.y, size, 'FD');
            doc.setFillColor(rgb.r, rgb.g, rgb.b);
            // @ts-ignore
            doc.setGState(new doc.GState({ opacity: isActionSpace ? 0.15 : 0.05 }));
            doc.circle(pos.x, pos.y, size, 'F');
            // @ts-ignore
            doc.setGState(new doc.GState({ opacity: 1.0 }));
            doc.setFillColor(rgb.r, rgb.g, rgb.b);
            doc.circle(pos.x, pos.y - size, 4.5, 'F'); 
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(8);
            doc.setFont('helvetica', 'bold');
            doc.text(String(pos.data.id), pos.x, pos.y - size + 1.2, {align: 'center', baseline: 'middle'});
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(9);
            const titleText = formatText(pos.data.title, settings.uppercaseText);
            const titleLines = doc.splitTextToSize(titleText, size * 1.8);
            doc.text(titleLines, pos.x, pos.y - 2, { align: 'center', baseline: 'middle' });
            doc.setFontSize(7);
            doc.setTextColor(60, 60, 60);
            const descText = formatText(pos.data.description, settings.uppercaseText);
            const descLines = doc.splitTextToSize(descText, size * 1.8);
            doc.text(descLines, pos.x, pos.y + (titleLines.length * 1.5), { align: 'center', baseline: 'top' });
            processedSpaces++;
            onProgress(startProgress + (processedSpaces * progressPerSpace), `Gerando tabuleiro...`);
        }
    }
};

const drawCardsPage = async (doc: jsPDF, gameData: GameData, settings: PdfSettings, onProgress: PdfProgressCallback, startProgress: number, endProgress: number) => {
    doc.addPage('a4', 'p');
    addBackgroundTexture(doc, 210, 297, '#FFFFFF');
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0,0,0);
    doc.text("Cartas para Recortar", 105, 15, { align: 'center' });
    const cards = gameData.cards;
    const cardW = 60; const cardH = 80; const marginX = 15; const marginY = 25; const cols = 3; const rows = 3; const perPage = cols * rows;
    const progressPerCard = (endProgress - startProgress) / (cards.length || 1);
    for (let i = 0; i < cards.length; i++) {
        if (i > 0 && i % perPage === 0) {
            doc.addPage('a4', 'p');
            addBackgroundTexture(doc, 210, 297, '#FFFFFF');
            doc.text("Cartas (Continuação)", 105, 15, { align: 'center' });
        }
        const idxOnPage = i % perPage;
        const r = Math.floor(idxOnPage / cols);
        const c = idxOnPage % cols;
        const x = marginX + (c * cardW);
        const y = marginY + (r * cardH);
        let typeColor = settings.colors.primary;
        const t = cards[i].type.toLowerCase();
        if(t.includes('revés') || t.includes('azar')) typeColor = '#EF4444';
        else if(t.includes('bônus') || t.includes('sorte')) typeColor = '#10B981';
        else if(t.includes('desafio') || t.includes('pergunta')) typeColor = '#3B82F6';
        else if(t.includes('evento')) typeColor = '#8B5CF6';
        const cBg = hexToRgb(settings.colors.cardBackground);
        const typeRgb = hexToRgb(typeColor);
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.1);
        // @ts-ignore
        if (typeof doc.setLineDash === 'function') doc.setLineDash([2, 2], 0);
        doc.rect(x, y, cardW, cardH); 
        // @ts-ignore
        if (typeof doc.setLineDash === 'function') doc.setLineDash([], 0);
        doc.setFillColor(cBg.r, cBg.g, cBg.b);
        doc.setDrawColor(100, 100, 100);
        doc.setLineWidth(0.2);
        doc.roundedRect(x + 1, y + 1, cardW - 2, cardH - 2, 3, 3, 'FD');
        doc.setDrawColor(typeRgb.r, typeRgb.g, typeRgb.b);
        doc.setLineWidth(1);
        doc.roundedRect(x + 4, y + 4, cardW - 8, cardH - 8, 2, 2, 'S');
        drawSymbol(doc, cards[i].type, x + cardW - 8, y + 10, 6, typeColor);
        doc.setFontSize(7);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(typeRgb.r, typeRgb.g, typeRgb.b);
        doc.text(cards[i].type.toUpperCase(), x + 6, y + 9);
        doc.setTextColor(0, 0, 0); 
        doc.setFontSize(11);
        const titleLines = doc.splitTextToSize(formatText(cards[i].title, settings.uppercaseText), cardW - 12);
        doc.text(titleLines, x + (cardW/2), y + 20, { align: 'center' });
        doc.setFontSize(10);
        const descLines = doc.splitTextToSize(formatText(cards[i].description, settings.uppercaseText), cardW - 12);
        doc.text(descLines, x + (cardW/2), y + 30, { align: 'center' });
        if (cards[i].options && cards[i].options!.length > 0) {
            doc.setFontSize(8);
            cards[i].options!.forEach((opt, optIdx) => {
                const optText = `${String.fromCharCode(97 + optIdx)}) ${formatText(opt, settings.uppercaseText)}`;
                doc.text(optText, x + 8, y + 45 + (optIdx * 4));
            });
        }
        if (cards[i].answer) {
            doc.setFontSize(8);
            doc.setFont('helvetica', 'bold'); 
            doc.text(`${settings.uppercaseText ? "RESPOSTA:" : "Resposta:"} ${formatText(cards[i].answer, settings.uppercaseText)}`, x + (cardW/2), y + cardH - 6, { align: 'center' });
        }
        onProgress(startProgress + (i * progressPerCard), `Gerando cartas...`);
    }
};

export const generatePdf = async (gameData: GameData, settings?: PdfSettings, onProgress?: PdfProgressCallback) => {
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const currentSettings: PdfSettings = settings || {
        layout: 'snake', cardStyle: 'fantasy', cardFontSize: 'medium', textureOpacity: 0.1, uppercaseText: false,
        colors: { primary: gameData.themeColors?.[0] || '#000', secondary: gameData.themeColors?.[1] || '#888', background: '#F3F4F6', cardBackground: '#FFFFFF' }
    };
    try {
        if (onProgress) onProgress(10, "Gerando Capa...");
        await drawCoverPage(doc, gameData, currentSettings);
        doc.addPage();
        doc.setFontSize(22);
        doc.text("Regras do Jogo", 105, 20, { align: 'center' });
        doc.setFontSize(11);
        const ruleLines = doc.splitTextToSize(gameData.rules, 170);
        doc.text(ruleLines, 20, 40);
        await drawBoardPage(doc, gameData, currentSettings, onProgress || (() => {}), 30, 60);
        await drawCardsPage(doc, gameData, currentSettings, onProgress || (() => {}), 60, 95);
        const safeTitle = gameData.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        doc.save(`${safeTitle}.pdf`);
        if (onProgress) onProgress(100, "Concluído!");
    } catch (e) {
        console.error("PDF Error:", e);
        throw e; 
    }
};
