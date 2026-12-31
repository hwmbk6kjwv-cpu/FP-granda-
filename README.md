# Ajustes de Arquivo Granda — versão online (Netlify)

- `public/index.html` — o sistema (gerado de /ajustes + `shim.js`, que troca os recursos do Claude pelo servidor).
- `netlify/functions/` — servidor: `login` (senha única), `db` (pedidos e cadastros), `arquivo` (PDFs/3D salvos), `ia` (Montar 3D via Netlify AI Gateway).
- Dados ficam no Netlify Blobs do próprio site (stores `granda-db`, `granda-arquivos`, `granda-config`).

Deploy: conectar este repositório ao projeto `granda-ajustes` na Netlify (build automático a cada atualização).

## Retalhos (Setor de Cortes) — `/retalhos/`
- `retalhos-src/` — fonte do sistema de retalhos (`index.html` + bibliotecas) e `shim-ret.js` (banco/downloads pelo servidor).
- `node build-retalhos.mjs` gera `public/retalhos/`.
- Acesso separado: senha própria do setor (cookie `granda_ret`). A senha da Granda entra como administrador e é a única que cria/troca a senha do setor.
- Servidor: `functions/api/ret-login.ts`, `functions/api/ret-db.ts` (só a coleção `retalhos` no D1). Estoque inicial em `functions/_lib/ret-semente.ts`.

## Checklist de obra — `/obras/`
- `public/obras/` — página, fotos de referência (`img.json`) e `servidor.js` (liga a página ao servidor). Sem link para os outros sistemas.
- Time BK: só leitura, sem senha. Admin Granda: senha própria (cookie `granda_obra`), independente das Fichas de Produção. Criada por link de uso único (`CONVITE` em `functions/_lib/obra.ts`) e trocada por quem já está logado.
- Relatório completo e PDF das observações: `resumo-pdf.js` (usa `jspdf.umd.min.js` 2.5.2), montado no aparelho de quem pede; Time BK e Admin podem gerar. Os textos passam por `functions/api/obra-texto.ts` (IA, usa `ANTHROPIC_API_KEY`), que guarda o resultado e volta ao original se o sentido parecer mudar.
- Servidor: `functions/api/obra-login.ts`, `obra-db.ts` (coleções `obra_*` no D1) e `obra-foto.ts` (KV, prefixo `obra-`).

## Rateio de Gastos — `/rateio/`
- `public/rateio/index.html` — lançamento de gastos entre Guilherme, Alysson, Peterson e Adilson, com rateio e acerto. Sem link para os outros sistemas.
- Aberto para quem tem o link (sem senha). Servidor: `functions/api/rateio-db.ts` (coleção `rateio_gastos` no D1).
