# Puzzle Adventure TypeScript

**Navegação** · [Tecnologias](#tecnologias) · [Requisitos](#requisitos) · [Instalação](#instalação) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

Projeto de estudo de lógica para puzzles em grade, algoritmos de caminho e validação de mapas usando TypeScript. O estado atual é uma biblioteca de lógica e não um jogo visual completo para navegador.

## Tecnologias

- TypeScript
- Executor de testes nativo do Node.js
- Node.js e npm
- GitHub Actions para build e testes automatizados

## Requisitos

- Node.js e npm
- Dependências instaladas com npm

## Instalação

```bash
npm ci
```

## Comandos

```bash
# Executar testes
npm test

# Compilar TypeScript
npm run build
```

## Estrutura

```text
.
├── src/
│   ├── index.ts
│   └── index.test.ts
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

<!-- mapa-arquitetura: referencia-2026-12-17 -->
## Mapa de arquitetura

```mermaid
flowchart TD
  subgraph MAPA["Fluxo do projeto"]
    subgraph interfaces["Entradas em src/index.ts"]
      Cli("Terminal<br/>--ascii, --check, --area")
      Biblioteca("Importação TypeScript<br/>GridBoard")
      Leitura("Leitura e validação<br/>mapa ASCII local")
    end
    subgraph dominio["Regras em src/index.ts"]
      Grade("Tabuleiro e paredes<br/>GridBoard")
      Menor("Menor caminho<br/>findPath")
      Area("Área conectada<br/>reachableArea")
      Painel("Prévia textual<br/>renderAscii")
    end
    Cli -->|lê arquivo quando solicitado| Leitura
    Leitura -->|cria tabuleiro e define pontas| Grade
    Biblioteca -->|instancia| Grade
    Grade -->|calcula rota| Menor
    Grade -->|conta células alcançáveis| Area
    Grade -->|desenha grade| Painel
    Painel -->|reutiliza a rota| Menor
  end
  class Cli,Biblioteca,Leitura entrada
  class Grade,Menor,Area,Painel regras
  classDef entrada fill:#dceafb,stroke:#456d91,color:#122337
  classDef regras fill:#dfefe5,stroke:#41715a,color:#153224
  classDef teste fill:#f5e9d4,stroke:#80663d,color:#332710
  style MAPA fill:#e4e8fb,stroke:#9b8cba,color:#232642
  style interfaces fill:#eef3ff,stroke:#8b80ad,color:#222440
  style dominio fill:#e9f4ef,stroke:#8b80ad,color:#222440
```

O [arquivo principal](src/index.ts) reúne a CLI e as regras reutilizáveis. A CLI lê mapas locais sem alterá-los; o tabuleiro existe em memória e não depende de servidor. Os [testes da CLI](src/ascii-cli.test.ts) e os [testes do tabuleiro](src/index.test.ts) exercitam as duas entradas.

## Áreas de estudo

- Representação de grade e células.
- Busca de caminhos e validação de conectividade.
- Testes automatizados para casos válidos e inválidos.

Consulte os módulos em `src/index.ts` para identificar as funções e os tipos exportados atualmente.

## Próximas melhorias

- Documentar a API pública de cada módulo com exemplos de entrada e saída.
- Adicionar cenários de teste para mapas maiores e casos-limite.
- Evoluir a lógica para uma interface visual somente quando essa camada for implementada.

Projeto de portfólio em desenvolvimento.

## Edição e análise de mapas

O `GridBoard` agora permite `clearObstacle(x, y)` para remover uma parede e `reachableArea({x, y})` para contar as células livres conectadas a uma posição inicial. Essas operações ajudam a validar níveis e a identificar regiões isoladas antes de publicar um puzzle. Posições inválidas ou bloqueadas retornam 0 em `reachableArea`; limpar uma coordenada inválida não altera o mapa. A busca é iterativa e usa no máximo a quantidade de células do tabuleiro.


Use `findPath(início, destino)` para obter o menor caminho, incluindo as duas pontas, ou `null` se não houver rota. A busca para ao descobrir o destino, sem preencher toda a tabela de predecessores antes de começar. Os buffers continuam limitados ao tamanho do tabuleiro.

## Prévia do tabuleiro no terminal

Depois de compilar, rode `node dist/index.js --ascii` para ver a rota no
tabuleiro de demonstração. Sem a opção, o comando mantém a saída resumida.
Use `node dist/index.js --help` para consultar as opções. Argumentos inválidos
exibem a sintaxe de uso e encerram com código 2, sem executar a demonstração.
Para visualizar outro tabuleiro em TypeScript, use a API:

```ts
const board = new GridBoard(3, 3);
board.setObstacle(1, 1);
console.log(board.renderAscii({ x: 0, y: 0 }, { x: 2, y: 2 }));
```

```text
S**
.#*
..G
```

A [prévia textual](docs/specs/001-renderizacao-ascii.md) desenha a rota sem
alterar as paredes. Sem caminho, mantém as pontas e as paredes. O limite da
prévia é 10.000 células; o limite do algoritmo de busca não muda.

### Reabrir um mapa local

Rode `node dist/index.js --ascii mapa.txt` para recalcular a rota em um
mapa retangular salvo em texto. Use `#` para paredes e `.` para células
livres, com um `S` e um `G` (ou um único `B` se coincidem). Um `*` de
uma prévia anterior é tratado como célula livre. Aceita LF ou CRLF e
até 10.000 células em 30.000 bytes.

A saída nesse modo contém apenas o mapa, sem o cabeçalho da demonstração,
e pode ser reimportada diretamente. Ao copiar da demo `--ascii` sem
arquivo, salve só as linhas do mapa. Arquivos inválidos retornam 2 sem
imprimir mapa; o arquivo de origem não é alterado. Veja a
[especificação da leitura](docs/specs/002-reabrir-mapa-ascii.md).

Para validar uma fase sem redesenhar o tabuleiro, use
`node dist/index.js --check mapa.txt`. O JSON informa se há um caminho
(`reachable`) e o número mínimo de movimentos (`moves`, ou `null` se não
houver rota). Com um único `B`, são zero movimentos. Um mapa válido sem
rota é um resultado normal (código 0); mapas inválidos saem com código 2
sem JSON. O arquivo original permanece intacto.

### Medir a área acessível

Rode `node dist/index.js --area mapa.txt` para contar as células alcançáveis
a partir de `S` (ou `B`), incluindo o próprio início. A busca anda apenas nas
quatro direções ortogonais e não modifica o mapa. Por exemplo, para um
arquivo com `S.G#.`, o resultado é `{"reachableCells":3}`: a parede
separa a última célula. Mesmo se o objetivo estiver isolado, a contagem
ainda descreve a área acessível. Use `--check` para testar se o objetivo
é alcançável e saber o número mínimo de movimentos.

## Validação e manutenção

Consulte o [guia técnico de validação](docs/GUIA_DE_VALIDACAO.md) antes de alterar o código: ele reúne os comandos, casos de regressão e limites atuais do projeto.

## Código e roteiro de estudo

Como evitar repetir uma posição durante a busca e o que isso muda na complexidade? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).
