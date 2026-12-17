# Decisões — Sucata Solar

Registro do orquestrador. Nada aqui copia outro jogo.

## 2026-12-16 — Fase 0, projeto base

- O cliente vive neste app (TypeScript, React, Three.js, Vite). A cena abre na rota `/`.
- Entrega desta fase: chão, sol, chassi Tatu (WASD, colisão, câmera atrás), mira do mouse e Lança-Engrenagens (disco que quica uma vez, vida, dano e renascimento). Dois alvos de sucata atiram de volta. Robôs que dirigem, rede e contas ainda não.
- Física Rapier e servidor autoritativo ficam para depois. Os números do Tatu estão em `src/sucata/balance/tatu.json`.
- Textos da interface desta fase estão em português. Inglês entra com o sistema de tradução, quando houver mais de uma tela.
- Balanceamento em JSON ainda não existe: não há números de jogo.

## Como a prévia sobe

Um comando, na raiz do projeto:

```bash
npm run dev
```

Ele já está em uso. Não publicar e não gastar com serviços externos sem aprovação.
