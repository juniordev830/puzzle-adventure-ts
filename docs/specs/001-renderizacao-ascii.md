# 001: prévia textual do tabuleiro

O autor de um puzzle precisa enxergar a rota calculada sem abrir um motor gráfico.

- `renderAscii(inicio, destino)` usa o caminho determinístico de `findPath`.
- Marca início `S`, destino `G`, mesma célula `B`, parede `#`, rota `*` e livre `.`.
- Quando não há rota, preserva as pontas e as paredes.
- Recusa pontas fora da grade, pontas bloqueadas e mais de 10.000 células.
- Não altera obstáculos nem o comportamento de `clearObstacle` ou `main`.
- Casos de aceitação em `src/index.test.ts`.
