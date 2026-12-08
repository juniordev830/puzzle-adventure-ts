# Reabrir um mapa ASCII

- `--ascii arquivo.txt` lê um mapa local retangular e imprime apenas o mapa
  com a rota recalculada. A saída pode ser reaberta pela mesma opção.
- Use `#` para parede, `.` para espaço livre, um `S` e um `G` para as
  pontas, ou um único `B` quando coincidem. Um `*` de uma rota anterior é
  tratado como espaço livre. Não interprete cabeçalhos ou outros caracteres.
- Aceite LF e CRLF, com ou sem quebra final; não aceite linhas vazias.
  Limites: 10.000 células e 30.000 bytes efetivamente lidos, com um byte
  adicional apenas para detectar excesso.
- Sem rota, mostre as pontas e paredes. Erros retornam 2 sem stdout.
  Sem arquivo, a demonstração anterior e seu cabeçalho continuam iguais.
  Nenhum arquivo é gravado.
