# Verificação e evolução — Puzzle Adventure TypeScript

## Escopo confirmado

Biblioteca TypeScript de lógica para puzzles em grade, não jogo visual final.

## Localização do código

`src/index.ts`, `src/index.test.ts`, `package.json`.

## Verificar localmente

`npm ci`, `npm audit`, `npm test`, `npm run build` e `npm run test:package`. O último comando valida o pacote em instalação offline de consumidor separado, importação TypeScript e execução CLI.

Use dados fictícios e registre no PR o comando, ambiente e resultado observado. Para projetos sem runtime instalado, marque a verificação como pendente em vez de afirmar que passou.

## Casos de regressão a cobrir

Validar mapas sem saída, grids vazios, coordenadas negativas, caminho mínimo, mapas desconectados e estado imutável entre chamadas.

## Limitações e próximo incremento

A suíte percorre exaustivamente os 64 arranjos de paredes da grade 2x3 (2.304 pares de origem/destino), comparando com Floyd–Warshall, e inclui limites de 10.000/1.000.000 células, 30.000 bytes, dados inválidos, links regulares e uma troca controlada do mapa para FIFO em Linux. O pacote não contém dependências de runtime. A licença autoral continua pendente do proprietário; não publique externamente. Uma interface de jogo no navegador permanece planejada, não faz parte desta biblioteca/CLI.

## Critérios de revisão

- [ ] O comportamento alterado está descrito com exemplo reproduzível.
- [ ] Há teste ou procedimento de validação compatível com o código real.
- [ ] Nenhuma chave, dado pessoal ou arquivo gerado foi incluído sem necessidade.
- [ ] A documentação distingue o implementado do planejado.
