# Gerador de Jogos de Tabuleiro Educativos

Aplicação React + Vite com função serverless em `/api/generate-game.ts` para gerar jogos de tabuleiro pedagógicos alinhados à BNCC e exportá-los em PDF pronto para impressão, mantendo a chave da API Gemini protegida no servidor.

## Variáveis de Ambiente

Crie um arquivo `.env.local` na raiz (ou copie de `.env.example`) com as variáveis abaixo:

```env
GEMINI_API_KEY=sua_chave_do_google_ai_studio
GEMINI_MODEL=gemini-3.1-flash-lite
```

- `GEMINI_API_KEY` **(obrigatória)**: chave da API do Google Gemini usada exclusivamente no servidor (`/api/generate-game.ts`).
- `GEMINI_MODEL` *(opcional)*: modelo Gemini utilizado na geração do jogo. Padrão: `gemini-3.1-flash-lite`.

> **Segurança:** Nunca versione `.env` ou `.env.local` nem exponha `GEMINI_API_KEY` com prefixo `VITE_`.

## Como Rodar Localmente

**Pré-requisitos:** Node.js 18+ e a [Vercel CLI](https://vercel.com/docs/cli) instalada (`npm i -g vercel`).

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie o arquivo de exemplo e preencha sua chave:
   ```bash
   cp .env.example .env.local
   ```
3. Inicie o projeto com `vercel dev` (necessário para executar localmente a função serverless `/api/generate-game`):
   ```bash
   vercel dev
   ```

*(Alternativamente, `npm run dev` também executa o servidor Express + Vite localmente delegando para a mesma função `/api/generate-game.ts`.)*

## Como Fazer Deploy no Vercel

1. Envie este repositório para o GitHub, GitLab ou Bitbucket.
2. Acesse [vercel.com/new](https://vercel.com/new) e importe o repositório.
3. Confirme as configurações do projeto (detectadas automaticamente):
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Em **Settings > Environment Variables**, adicione:
   - `GEMINI_API_KEY` = sua chave do Google AI Studio
   - `GEMINI_MODEL` = `gemini-3.1-flash-lite` *(opcional)*
5. Clique em **Deploy**. O Vercel publicará o frontend estático a partir de `dist` e a função serverless em `/api/generate-game`.
