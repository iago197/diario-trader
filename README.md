# Papyrus (nome provisório)

Diário de trades e estudos para Windows, com um trader de IA didático (Wyckoff, SMC e análise técnica). Feito por Iago Anper para uso próprio e dos mentorados. Conteúdo educacional: o software não dá sinal de entrada nem recomendação de investimento.

**Baixar o instalador do Windows:** https://github.com/iago197/diario-trader/releases/latest/download/Papyrus-Setup.exe

Na primeira instalação, o Windows pode mostrar "O Windows protegeu o computador". Clique em **Mais informações** e depois em **Executar assim mesmo**.

## O que tem na versão 0.1 (MVP)

- Registro de trades com prints (Ctrl+V), setup, contexto, emoções e plano
- Lista com filtros, detalhe do trade e exportação em CSV
- Painel: resultado, acerto, payoff, expectativa, fator de lucro, drawdown, R médio, curva de capital, resultado por setup, ativo, horário, dia da semana e emoção, calendário
- Caderno de estudos com prints e etiquetas
- Mentor Pavio, trader de IA (Gemini, plano gratuito, chave do próprio usuário): chat, análise de print com marcações desenhadas no gráfico, exemplos em gráfico e revisão de trade
- Biblioteca com 32 conceitos (candles e padrões, figuras gráficas, análise técnica, Teoria de Dow, Elliott, SMC, Wyckoff, risco e estatística) com gráficos-exemplo prontos, que responde perguntas conceituais sem gastar IA
- Importação do Relatório de Performance do Profit (CSV)
- Backup e restauração em um único arquivo .zip

## Fase 2

- Plano de trading: risco por trade, perda máxima e meta do dia, limite de trades, horário, ativos e setups permitidos, regras em checklist; alertas e marcação de trades fora do plano
- Calculadora de posição (no registro do trade e avulsa), com alvos 1R/2R/3R
- Revisão semanal guiada, com resumo automático e comentário do trader de IA

## Dados e privacidade

Tudo fica no computador de quem usa. A chave da IA fica só no PC e não entra no backup. Nunca coloque relatórios reais, backups ou chaves neste repositório.

## Desenvolvimento

- Interface: HTML, CSS e JavaScript puros em `src/` (sem etapa de build)
- App: Tauri 2 em `src-tauri/` (Windows agora, Android depois)
- Testes: `npm test`
- O instalador é gerado pelo GitHub Actions a cada envio para `main`.

## Identidade (provisória)

- Nome: Papyrus (do latim *papyrus*, origem da palavra "pavio")
- Logo: caderno aberto com a linha do gráfico
- Cores: Azul Terminal (tema escuro) e Tinta e Papel (tema claro)
- Mentor: Pavio, uma vela-candle séria nas cores do tema
