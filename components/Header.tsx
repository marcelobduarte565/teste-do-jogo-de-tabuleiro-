
import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="text-center mb-8">
      <h1 className="text-5xl font-extrabold text-white sm:text-6xl md:text-7xl">
        Gerador de Jogo de Tabuleiro 
        <span className="text-teal-400"> AI</span>
      </h1>
      <p className="mt-4 text-lg text-gray-400 max-w-2xl mx-auto">
        Transforme suas ideias em jogos de tabuleiro completos com o poder da IA.
      </p>
    </header>
  );
};

export default Header;
