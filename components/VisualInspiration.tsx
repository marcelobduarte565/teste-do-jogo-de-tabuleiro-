
import React from 'react';
import type { GroundingMetadata } from '../types';
import ReactMarkdown from 'react-markdown'; // Note: We don't have react-markdown in importmap, so we will render basic text for now to be safe, or assume user installs it. Let's stick to safe text rendering.

interface VisualInspirationProps {
  aesthetic?: {
    suggestions: string;
    sources: GroundingMetadata[];
  };
}

const VisualInspiration: React.FC<VisualInspirationProps> = ({ aesthetic }) => {
  if (!aesthetic) return null;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h3 className="text-3xl font-bold text-teal-300 mb-2">Inspiração Visual & Direção de Arte</h3>
        <p className="text-gray-400">Referências encontradas na web para dar vida ao seu jogo.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Coluna de Sugestões de Texto */}
        <div className="lg:col-span-2 bg-gray-800 p-6 rounded-xl border border-gray-700 shadow-lg">
          <h4 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
            <span className="text-2xl">🎨</span> Sugestões de Estilo
          </h4>
          <div className="prose prose-invert prose-teal max-w-none text-gray-300 whitespace-pre-line leading-relaxed">
             {/* Renderização simples do texto formatado da IA */}
             {aesthetic.suggestions}
          </div>
        </div>

        {/* Coluna de Fontes (Grounding) */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-gray-800 p-6 rounded-xl border border-gray-700 shadow-lg">
            <h4 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <span className="text-2xl">🌐</span> Fontes & Referências
            </h4>
            
            {aesthetic.sources.length > 0 ? (
              <ul className="space-y-3">
                {aesthetic.sources.map((source, idx) => (
                  <li key={idx} className="group">
                    <a 
                      href={source.uri} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="block p-3 rounded-lg bg-gray-700/50 hover:bg-gray-700 border border-gray-600 hover:border-teal-500 transition-all duration-200"
                    >
                      <span className="text-teal-400 font-medium text-sm block mb-1 group-hover:underline">
                        {source.title}
                      </span>
                      <span className="text-xs text-gray-500 truncate block">
                        {source.uri}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-500 italic text-sm">Nenhuma fonte direta retornada pela busca.</p>
            )}
          </div>

          <div className="bg-gradient-to-br from-teal-900/30 to-purple-900/30 p-6 rounded-xl border border-white/10">
             <h5 className="font-bold text-teal-200 mb-2">Dica de Design</h5>
             <p className="text-sm text-gray-400">
               Use estas referências para guiar a criação de imagens com IA (como Imagen ou Midjourney) ou para instruir um ilustrador humano.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VisualInspiration;
