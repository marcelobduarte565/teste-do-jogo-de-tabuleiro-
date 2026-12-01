
import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="text-center mb-6">
      <div className="inline-flex items-center justify-center p-3 bg-amber-100/80 text-amber-700 rounded-2xl mb-3 shadow-sm border border-amber-200/60">
        <span className="text-3xl">🎲</span>
      </div>
      <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold italic text-stone-800 tracking-tight leading-tight">
        Gerador de Jogos de Tabuleiro
        <span className="text-teal-600 block sm:inline sm:ml-2">de Geografia</span>
      </h1>
      <p className="mt-2 text-base sm:text-lg text-stone-600 max-w-2xl mx-auto font-medium">
        Crie tabuleiros e cartas pedagógicas de Geografia personalizadas para suas aulas em segundos.
      </p>
    </header>
  );
};

export default Header;
