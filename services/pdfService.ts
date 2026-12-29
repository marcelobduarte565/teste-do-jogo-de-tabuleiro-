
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

    // Faixa decorativa com a cor secundária do tema
    const secondaryRgb = hexToRgb(settings.colors.secondary);
    doc.setDrawColor(secondaryRgb.r, secondaryRgb.g, secondaryRgb.b);
    doc.setLineWidth(1.2);
    doc.roundedRect(18, 22, 174, 253, 8, 8, 'S');
    doc.setFillColor(secondaryRgb.r, secondaryRgb.g, secondaryRgb.b);
    doc.roundedRect(24, 34, 162, 54, 6, 6, 'F');

    // Capa com imagem (quando existir) ou emblema central do jogo
    if (gameData.coverImage) {
        try {
            const lowerCover = gameData.coverImage.toLowerCase();
            const format = lowerCover.startsWith('data:image/png') ? 'PNG' : 'JPEG';
            doc.setFillColor(255, 255, 255);
            doc.roundedRect(45, 96, 120, 90, 4, 4, 'F');
            // Encaixa a imagem na moldura mantendo a proporção (sem esticar)
            const boxX = 49, boxY = 100, boxW = 112, boxH = 82;
            const props = doc.getImageProperties(gameData.coverImage);
            const ratio = props.width > 0 && props.height > 0 ? props.width / props.height : boxW / boxH;
            let drawW = boxW, drawH = boxW / ratio;
            if (drawH > boxH) { drawH = boxH; drawW = boxH * ratio; }
            doc.addImage(gameData.coverImage, format, boxX + (boxW - drawW) / 2, boxY + (boxH - drawH) / 2, drawW, drawH);
            if (gameData.imageCredit) {
                const c = gameData.imageCredit;
                const author = c.author.length > 90 ? `${c.author.slice(0, 87)}...` : c.author;
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(6.5);
                doc.setFont('helvetica', 'normal');
                const link = /^https:\/\//.test(c.sourceUrl) ? ` · ${c.sourceUrl}` : '';
                const creditLines = doc.splitTextToSize(`Imagem: ${author} · ${c.license} · ${c.source}${link}`, 160).slice(0, 3);
                doc.text(creditLines, 105, 189, { align: 'center' });
            }
        } catch (e) {
            console.warn('Erro ao embutir imagem de capa no PDF:', e);
            doc.setFillColor(255, 255, 255);
            doc.circle(105, 138, 36, 'F');
            drawDieIcon(doc, 105, 138, 42);
        }
    } else {
        doc.setFillColor(255, 255, 255);
        doc.circle(105, 138, 36, 'F');
        drawDieIcon(doc, 105, 138, 42);
    }

    // Título sobre o bloco temático
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(26);
    doc.setFont('helvetica', 'bold');
    const titleLines = doc.splitTextToSize(gameData.title.toUpperCase(), 148).slice(0, 3);
    doc.text(titleLines, 105, 56, { align: 'center' });

    // Descrição do jogo
    doc.setFontSize(13);
    doc.setFont('helvetica', 'normal');
    const descLines = doc.splitTextToSize(gameData.description, 156);
    doc.text(descLines, 105, 200, { align: 'center' });

    // Resumo e BNCC
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`${gameData.board.length} CASAS  •  ${gameData.cards.length} CARTAS`, 105, 256, { align: 'center' });

    if (gameData.bncc) {
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const bnccLine = gameData.bncc.verificar
            ? `Habilidade BNCC: ${gameData.bncc.code} (conferir no documento oficial)`
            : `Habilidade BNCC: ${gameData.bncc.code}`;
        doc.text(bnccLine, 105, 268, { align: 'center' });
    }
};

const drawDirectionalArrow = (doc: jsPDF, fromX: number, fromY: number, toX: number, toY: number, colorRgb: { r: number; g: number; b: number }, size: number = 3.2) => {
    const angle = Math.atan2(toY - fromY, toX - fromX);
    const midX = (fromX + toX) / 2;
    const midY = (fromY + toY) / 2;

    const tipX = midX + size * Math.cos(angle);
    const tipY = midY + size * Math.sin(angle);

    const leftX = midX - size * Math.cos(angle - Math.PI / 5.5);
    const leftY = midY - size * Math.sin(angle - Math.PI / 5.5);

    const rightX = midX - size * Math.cos(angle + Math.PI / 5.5);
    const rightY = midY - size * Math.sin(angle + Math.PI / 5.5);

    doc.setFillColor(colorRgb.r, colorRgb.g, colorRgb.b);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.2);
    // @ts-ignore
    if (typeof doc.triangle === 'function') {
        doc.triangle(tipX, tipY, leftX, leftY, rightX, rightY, 'FD');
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
            const lowerTex = gameData.boardTexture.toLowerCase();
            if (lowerTex.startsWith('data:image/png') || lowerTex.startsWith('data:image/jpeg') || lowerTex.startsWith('data:image/jpg')) {
                try {
                    const format = lowerTex.startsWith('data:image/png') ? 'PNG' : 'JPEG';
                    // @ts-ignore
                    doc.setGState(new doc.GState({ opacity: settings.textureOpacity }));
                    doc.addImage(gameData.boardTexture, format, 0, 0, 297, 210);
                    // @ts-ignore
                    doc.setGState(new doc.GState({ opacity: 1.0 }));
                } catch (e) {}
            } else {
                // Padrão sutil geométrico equivalente à textura padrão para PDF vetorial
                const dotRgb = hexToRgb(settings.colors.primary);
                doc.setFillColor(dotRgb.r, dotRgb.g, dotRgb.b);
                try {
                    // @ts-ignore
                    doc.setGState(new doc.GState({ opacity: Math.min(0.12, settings.textureOpacity * 0.4) }));
                    for (let gx = 16; gx < 290; gx += 16) {
                        for (let gy = 16; gy < 200; gy += 16) {
                            doc.circle(gx, gy, 0.7, 'F');
                        }
                    }
                    // @ts-ignore
                    doc.setGState(new doc.GState({ opacity: 1.0 }));
                } catch (e) {}
            }
        }
        const primaryRgb = hexToRgb(settings.colors.primary);
        doc.setDrawColor(primaryRgb.r, primaryRgb.g, primaryRgb.b);
        doc.setLineWidth(1.8);
        doc.roundedRect(8, 8, 281, 194, 4, 4, 'S');

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(20, 20, 20);
        const headerTitle = totalPages > 1 
            ? `${formatText(gameData.title, settings.uppercaseText)} - Tabuleiro (Parte ${pageIndex + 1} de ${totalPages})`
            : `${formatText(gameData.title, settings.uppercaseText)} - Tabuleiro`;
        doc.text(headerTitle, 14, 16);

        const startIdx = pageIndex * SPACES_PER_PAGE;
        const endIdx = Math.min(startIdx + SPACES_PER_PAGE, totalSpaces);
        const nodes = gameData.board.slice(startIdx, endIdx);
        const cols = 5; 
        const rows = 3;
        const marginX = 20; 
        const marginY = 22; 
        const availableW = 297 - (2 * marginX);
        const availableH = 210 - (2 * marginY);
        const colW = availableW / cols;
        const rowH = availableH / rows;

        const positions = nodes.map((node, i) => {
            const relIndex = i;
            const row = Math.floor(relIndex / cols);
            let col = relIndex % cols;
            if (row % 2 !== 0) col = cols - 1 - col;
            return { x: marginX + (col * colW) + (colW / 2), y: marginY + (row * rowH) + (rowH / 2), data: node };
        });
        
        // 1. Traçado do Percurso (tom mais forte e visível)
        const darkTrackRgb = {
            r: Math.max(20, Math.floor(primaryRgb.r * 0.75)),
            g: Math.max(30, Math.floor(primaryRgb.g * 0.75)),
            b: Math.max(40, Math.floor(primaryRgb.b * 0.75))
        };

        // Linha principal do percurso
        doc.setDrawColor(darkTrackRgb.r, darkTrackRgb.g, darkTrackRgb.b);
        doc.setLineWidth(5); 
        doc.setLineCap('round');
        doc.setLineJoin('round');
        for (let i = 0; i < positions.length - 1; i++) {
            doc.line(positions[i].x, positions[i].y, positions[i+1].x, positions[i+1].y);
        }

        // Listra interna contrastante do percurso
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(1.4);
        // @ts-ignore
        if (typeof doc.setLineDash === 'function') doc.setLineDash([2.5, 2], 0);
        for (let i = 0; i < positions.length - 1; i++) {
            doc.line(positions[i].x, positions[i].y, positions[i+1].x, positions[i+1].y);
        }
        // @ts-ignore
        if (typeof doc.setLineDash === 'function') doc.setLineDash([], 0);

        // Setas direcionais no meio de cada segmento indicando o caminho a seguir
        for (let i = 0; i < positions.length - 1; i++) {
            drawDirectionalArrow(doc, positions[i].x, positions[i].y, positions[i+1].x, positions[i+1].y, { r: 255, g: 255, b: 255 }, 3.6);
        }

        // 2. Casas em Formato Quadrado / Retangular com Espaçamento Amplo
        const spaceW = 37; 
        const spaceH = 34;
        const halfW = spaceW / 2;
        const halfH = spaceH / 2;

        for (const pos of positions) {
            const sqX = pos.x - halfW;
            const sqY = pos.y - halfH;

            let color = '#64748B'; 
            let typeLabel = 'LIVRE';
            let isActionSpace = true;
            
            if (pos.data.type === 'start') { 
                color = '#059669'; 
                typeLabel = 'INICIO'; 
            } else if (pos.data.type === 'finish') { 
                color = '#D97706'; 
                typeLabel = 'CHEGADA'; 
            } else if (pos.data.type === 'bonus') { 
                color = '#10B981'; 
                typeLabel = 'BONUS'; 
            } else if (pos.data.type === 'penalty') { 
                color = '#E11D48'; 
                typeLabel = 'REVES'; 
            } else if (pos.data.type === 'challenge') { 
                color = '#0284C7'; 
                typeLabel = 'DESAFIO'; 
            } else if (pos.data.type === 'empty') { 
                color = '#94A3B8'; 
                typeLabel = 'LIVRE'; 
                isActionSpace = false; 
            }

            const rgb = hexToRgb(color);

            // Fundo do quadrado (branco com borda colorida e cantos arredondados)
            doc.setFillColor(255, 255, 255);
            doc.setDrawColor(rgb.r, rgb.g, rgb.b);
            doc.setLineWidth(1.2);
            doc.roundedRect(sqX, sqY, spaceW, spaceH, 2.5, 2.5, 'FD');

            // Faixa de cabeçalho sutil
            doc.setFillColor(rgb.r, rgb.g, rgb.b);
            // @ts-ignore
            doc.setGState(new doc.GState({ opacity: isActionSpace ? 0.14 : 0.07 }));
            doc.roundedRect(sqX + 0.5, sqY + 0.5, spaceW - 1.0, 6.2, 2, 2, 'F');
            // @ts-ignore
            doc.setGState(new doc.GState({ opacity: 1.0 }));

            // Círculo com o Número da Casa
            doc.setFillColor(rgb.r, rgb.g, rgb.b);
            doc.circle(sqX + 4.5, sqY + 3.6, 2.8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(7);
            doc.setFont('helvetica', 'bold');
            doc.text(String(pos.data.id), sqX + 4.5, sqY + 3.9, { align: 'center', baseline: 'middle' });

            // Etiqueta de Tipo em texto limpo (sem emojis que quebram fontes do PDF)
            doc.setFontSize(6);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(rgb.r, rgb.g, rgb.b);
            doc.text(typeLabel, sqX + spaceW - 2.5, sqY + 3.8, { align: 'right', baseline: 'middle' });

            // Título da Casa (ajustado com margens adequadas)
            doc.setTextColor(20, 20, 20);
            doc.setFontSize(7.5);
            doc.setFont('helvetica', 'bold');
            const titleText = formatText(pos.data.title || `Casa ${pos.data.id}`, settings.uppercaseText);
            const rawTitleLines = doc.splitTextToSize(titleText, spaceW - 4);
            const titleLines = rawTitleLines.slice(0, 2);
            doc.text(titleLines, pos.x, sqY + 11.5, { align: 'center' });

            // Descrição da Ação
            doc.setFontSize(6.2);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(60, 60, 60);
            const descText = formatText(pos.data.description || '', settings.uppercaseText);
            const rawDescLines = doc.splitTextToSize(descText, spaceW - 4);
            const descLines = rawDescLines.slice(0, 3);
            const descStartY = sqY + 11.8 + (titleLines.length * 3.2);
            doc.text(descLines, pos.x, descStartY, { align: 'center' });

            processedSpaces++;
            onProgress(startProgress + (processedSpaces * progressPerSpace), `Gerando tabuleiro...`);
        }
    }
};

function cleanOptionText(text: string): string {
    if (!text) return '';
    let cleaned = text.trim();
    // 1. Remove loops repetitivos de palavras (ex: "PROLONGADA PROLONGADA...")
    cleaned = cleaned.replace(/(\b[\wÀ-ÿ]+\b)(?:\s+\1){2,}/gi, '$1');
    // 2. Remove loops repetitivos de frases de 2 palavras
    cleaned = cleaned.replace(/(\b[\wÀ-ÿ]+\s+[\wÀ-ÿ]+\b)(?:\s+\1){2,}/gi, '$1');
    // 3. Remove prefixos duplicados como "A)", "A -", "A.", "a)", "1)", "(A)", "[A]", "A: ", etc.
    cleaned = cleaned.replace(/^(?:\([A-Da-d0-9]\)|\[[A-Da-d0-9]\]|[A-Da-d0-9][\)\.\:\]]|[A-Da-d0-9]\s*-\s+)\s*/, '').trim();
    // 4. Limite de segurança de caracteres
    if (cleaned.length > 85) {
        cleaned = cleaned.substring(0, 82).trim() + '...';
    }
    return cleaned;
}

const drawCardsPage = async (doc: jsPDF, gameData: GameData, settings: PdfSettings, onProgress: PdfProgressCallback, startProgress: number, endProgress: number) => {
    const cards = gameData.cards || [];
    if (cards.length === 0) return;

    // 3 x 3 cartas ocupando a folha A4 quase de margem a margem (6 mm nas laterais e embaixo)
    const cols = 3; 
    const rows = 3; 
    const marginX = 6; 
    const marginY = 22; 
    const marginBottom = 6;
    const cardW = (210 - 2 * marginX) / cols;              // 66 mm
    const cardH = (297 - marginY - marginBottom) / rows;   // ~89,7 mm
    const S = cardW / 60; // fator de escala em relação ao tamanho antigo (60 x 82 mm)
    const T = S * 1.2;    // texto um pouco maior para aproveitar o espaço da carta
    const perPage = cols * rows;
    const totalCardPages = Math.ceil(cards.length / perPage);
    const progressPerCard = (endProgress - startProgress) / cards.length;

    // Dynamic Font Sizes based on Settings
    const isSmall = settings.cardFontSize === 'small';
    const isLarge = settings.cardFontSize === 'large';

    for (let i = 0; i < cards.length; i++) {
        const pageIdx = Math.floor(i / perPage);
        const isFirstOfPage = i % perPage === 0;

        if (isFirstOfPage) {
            doc.addPage('a4', 'p');
            addBackgroundTexture(doc, 210, 297, '#FFFFFF');
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(30, 30, 30);
            const pageTitle = totalCardPages > 1 
                ? `Cartas para Recortar (Página ${pageIdx + 1} de ${totalCardPages})` 
                : "Cartas para Recortar";
            doc.text(pageTitle, 105, 14, { align: 'center' });
            
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(120, 120, 120);
            doc.text(`Total de ${cards.length} cartas • Recorte nas linhas pontilhadas`, 105, 19, { align: 'center' });
        }

        const idxOnPage = i % perPage;
        const r = Math.floor(idxOnPage / cols);
        const c = idxOnPage % cols;
        const x = marginX + (c * cardW);
        const y = marginY + (r * cardH);

        const card = cards[i];
        let typeColor = settings.colors.primary;
        const t = (card.type || '').toLowerCase();
        
        if (t.includes('revés') || t.includes('reves') || t.includes('azar') || t.includes('penalidade')) {
            typeColor = '#E11D48'; // Rose/Red
        } else if (t.includes('bônus') || t.includes('bonus') || t.includes('sorte') || t.includes('recompensa')) {
            typeColor = '#059669'; // Emerald
        } else if (t.includes('desafio') || t.includes('pergunta') || t.includes('quiz')) {
            typeColor = '#0284C7'; // Sky/Blue
        } else if (t.includes('evento') || t.includes('história')) {
            typeColor = '#7C3AED'; // Purple
        }

        const cBg = hexToRgb(settings.colors.cardBackground || '#FFFFFF');
        const typeRgb = hexToRgb(typeColor);
        const hasOptions = Array.isArray(card.options) && card.options.length > 0;

        // 1. Linhas de corte (pontilhadas)
        doc.setDrawColor(210, 210, 210);
        doc.setLineWidth(0.15);
        // @ts-ignore
        if (typeof doc.setLineDash === 'function') doc.setLineDash([1.5, 1.5], 0);
        doc.rect(x, y, cardW, cardH); 
        // @ts-ignore
        if (typeof doc.setLineDash === 'function') doc.setLineDash([], 0);

        // 2. Fundo e Borda Externa do Card
        doc.setFillColor(cBg.r, cBg.g, cBg.b);
        doc.setDrawColor(220, 220, 220);
        doc.setLineWidth(0.2);
        doc.roundedRect(x + 1, y + 1, cardW - 2, cardH - 2, 2.5, 2.5, 'FD');

        // 3. Moldura com Cor Temática
        doc.setDrawColor(typeRgb.r, typeRgb.g, typeRgb.b);
        doc.setLineWidth(0.8);
        doc.roundedRect(x + 2.5, y + 2.5, cardW - 5, cardH - 5, 2, 2, 'S');

        // 4. Cabeçalho da Carta (Tipo & Ícone)
        doc.setFillColor(typeRgb.r, typeRgb.g, typeRgb.b);
        // @ts-ignore
        doc.setGState(new doc.GState({ opacity: 0.12 }));
        doc.roundedRect(x + 3.5, y + 3.5, cardW - 7, 6.5 * S, 1.5, 1.5, 'F');
        // @ts-ignore
        doc.setGState(new doc.GState({ opacity: 1.0 }));

        drawSymbol(doc, card.type, x + cardW - 7, y + 3.5 + 3.25 * S, 4.2 * S, typeColor);

        doc.setFontSize(6.2 * S);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(typeRgb.r, typeRgb.g, typeRgb.b);
        const typeLabel = (card.type || 'CARTA').toUpperCase();
        doc.text(typeLabel, x + 5.2, y + 3.5 + 3.7 * S);

        // 5. Título da Carta
        const titlePt = T * (hasOptions ? (isSmall ? 7.5 : isLarge ? 9.0 : 8.2) : (isSmall ? 8.5 : isLarge ? 10.5 : 9.5));
        doc.setTextColor(20, 20, 20); 
        doc.setFontSize(titlePt);
        doc.setFont('helvetica', 'bold');
        const formattedTitle = formatText(card.title || 'Carta', settings.uppercaseText);
        const titleLines = doc.splitTextToSize(formattedTitle, cardW - 8);
        const renderedTitleLines = titleLines.slice(0, 2);
        doc.text(renderedTitleLines, x + (cardW / 2), y + 13.8 * S, { align: 'center' });

        let curY = y + 13.8 * S + (renderedTitleLines.length * (titlePt * 0.36)) + 1.2;

        // 6. Descrição / Pergunta (Completa sem corte abrupto)
        const descPt = T * (hasOptions ? (isSmall ? 6.2 : isLarge ? 7.2 : 6.6) : (isSmall ? 7.5 : isLarge ? 9.0 : 8.2));
        doc.setFontSize(descPt);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(45, 45, 45);
        const formattedDesc = formatText(card.description || '', settings.uppercaseText);
        const rawDescLines = doc.splitTextToSize(formattedDesc, cardW - 8);
        const maxDescLines = hasOptions ? 4 : 8;
        const descLines = rawDescLines.slice(0, maxDescLines);
        doc.text(descLines, x + 4, curY);

        curY += (descLines.length * (descPt * 0.38)) + 1.5;

        // 7. Opções de Múltipla Escolha (com limpeza de prefixos e quebra de linha segura)
        if (hasOptions && card.options) {
            const optPt = T * (isSmall ? 5.8 : isLarge ? 6.8 : 6.2);
            doc.setFontSize(optPt);
            const opts = card.options.slice(0, 4);
            const maxOptionsY = y + cardH - 14.5 * S;
            
            opts.forEach((opt, optIdx) => {
                if (curY >= maxOptionsY) return;

                const prefix = `${String.fromCharCode(65 + optIdx)}) `;
                const cleanOpt = cleanOptionText(opt);
                const formattedOpt = formatText(cleanOpt, settings.uppercaseText);
                const optLines = doc.splitTextToSize(formattedOpt, cardW - 13).slice(0, 2);
                
                // Letra da alternativa (A, B, C, D)
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(typeRgb.r, typeRgb.g, typeRgb.b);
                doc.text(prefix, x + 4.2, curY);

                // Texto da alternativa (renderiza até 2 linhas por alternativa sem invadir rodapé)
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(35, 35, 35);
                optLines.forEach((line: string, lineIdx: number) => {
                    const lineY = curY + (lineIdx * (optPt * 0.36));
                    if (lineY < maxOptionsY) {
                        doc.text(line, x + 8.5, lineY);
                    }
                });

                curY += (optLines.length * (optPt * 0.36)) + 1.2;
            });
        }

        // 8. Resposta / Gabarito no rodapé da carta (exibe apenas quando houver resposta válida)
        const rawAns =
            typeof card.answer === 'string' && card.answer.trim().length > 0 ? card.answer.trim() : '';
        
        if (rawAns) {
            const cleanAns = cleanOptionText(rawAns);
            const footerBoxH = 9.5 * S;
            const footerY = y + cardH - footerBoxH - 3.2;
            const centerX = x + (cardW / 2);

            // Caixa de destaque para a resposta correta
            doc.setFillColor(246, 248, 250);
            doc.setDrawColor(205, 212, 222);
            doc.setLineWidth(0.35);
            doc.roundedRect(x + 3.5, footerY, cardW - 7, footerBoxH, 1.5, 1.5, 'FD');

            // Rótulo "GABARITO / RESPOSTA"
            doc.setFontSize(5.2 * S);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(100, 110, 125);
            const guideLabel = settings.uppercaseText ? "GABARITO / RESPOSTA" : "Gabarito / Resposta";
            doc.text(guideLabel, centerX, footerY + 2.8 * S, { align: 'center' });

            // Resposta em destaque normal (com split para caber perfeitamente)
            const ansPt = S * (isSmall ? 6.0 : isLarge ? 7.5 : 6.6);
            doc.setFontSize(ansPt);
            doc.setFont('helvetica', 'bold'); 
            doc.setTextColor(20, 25, 35);
            const formattedAns = formatText(cleanAns, settings.uppercaseText);
            const ansLines = doc.splitTextToSize(formattedAns, cardW - 9);
            
            if (ansLines.length === 1) {
                doc.text(ansLines[0], centerX, footerY + 7.0 * S, { align: 'center' });
            } else {
                doc.text(ansLines[0], centerX, footerY + 5.8 * S, { align: 'center' });
                if (ansLines[1]) {
                    doc.text(ansLines[1], centerX, footerY + 8.4 * S, { align: 'center' });
                }
            }
        }

        processedSpacesProgress(onProgress, startProgress + ((i + 1) * progressPerCard), `Gerando carta ${i + 1} de ${cards.length}...`);
    }
};

const processedSpacesProgress = (onProgress: PdfProgressCallback, value: number, msg: string) => {
    if (typeof onProgress === 'function') {
        onProgress(Math.min(99, Math.round(value)), msg);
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
