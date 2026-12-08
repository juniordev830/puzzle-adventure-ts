# Opções da demonstração

O terminal deve avisar quando uma opção digitada não existe, em vez de concluir a demonstração sem o mapa esperado.

- Sem argumentos e com `--ascii`, preservar as saídas atuais.
- `--help` imprime somente a sintaxe de uso em stdout e termina com código 0.
- Argumentos desconhecidos, posicionais ou extras imprimem a sintaxe em stderr, sem saída da demonstração, e terminam com código 2.
- Não mudar a API da biblioteca ou a grade da demonstração.
