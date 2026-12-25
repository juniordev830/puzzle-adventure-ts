# Puzzle Adventure TypeScript

**Navegação** · [Tecnologias](#tecnologias) · [Requisitos](#requisitos) · [Instalação](#instalação) · [Código e estudo](docs/ENGENHARIA_REVERSA.md)

Biblioteca e ferramenta de terminal para criar, revisar e validar puzzles em grade. A versão 1.0.1 resolve o caminho mínimo, mede a conectividade e renderiza mapas ASCII localmente. Serve a desenvolvedores de jogos e autores de níveis; não é um jogo visual completo para navegador.

## Tecnologias

- TypeScript
- Executor de testes nativo do Node.js
- Node.js e npm
- GitHub Actions para build e testes automatizados

## Requisitos

- Node.js 20 ou superior e npm (Node.js 24 recomendado; a CI verifica as versões 20 e 24).
- Dependências de desenvolvimento instaladas com npm; o pacote compilado não tem dependências de execução.

## Instalação

```bash
npm ci
```

## Comandos

```bash
# Executar testes
npm test

# Compilar TypeScript e declarações da biblioteca
npm run build

# Testar pacote local, CLI e consumo TypeScript isolado
npm run test:package
```

## Estrutura

```text
.
├── src/
│   ├── index.ts
│   ├── index.test.ts
│   └── ascii-cli.test.ts
├── scripts/
│   └── package.test.cjs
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
      Cli("Terminal<br/>node dist/index.js ou puzzle-adventure")
      Biblioteca("Importação JS/TypeScript<br/>GridBoard e Point")
      Leitura("Leitura limitada<br/>descritor regular + parser ASCII")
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

### API pública

| API | Contrato |
| --- | --- |
| `Point` | Coordenadas inteiras `{ x, y }`, a partir de zero. |
| `new GridBoard(width, height)` | Dimensões inteiras positivas; máximo de 1.000.000 de células; lança `RangeError` se inválidas. |
| `board.width / board.height` | Dimensões somente leitura. |
| `setObstacle(x,y) / clearObstacle(x,y)` | Adiciona/remove uma parede; ignora coordenadas inválidas. |
| `isValid(x,y) / isObstacle(x,y)` | Booleanos; posição inválida não é considerada obstáculo. |
| `findPath(start,goal)` | Caminho mínimo ortogonal, incluindo as pontas; `null` para coordenadas fora da grade, bloqueadas ou sem rota. |
| `reachableArea(start)` | Número de células livres conectadas; 0 para coordenadas fora da grade ou bloqueadas. |
| `renderAscii(start,goal)` | Mapa textual sem mutação; até 10.000 células; erro para pontas inválidas ou bloqueadas. |
| `main(showAscii=false)` | Demonstração no terminal; não é necessária para usar o tabuleiro. |

A busca em largura usa ordem direita, esquerda, baixo, cima para desempatar;
o estado do tabuleiro não muda nas consultas. O custo temporal é O(V) no
pior caso para V células; os buffers de busca são O(V). Os pontos seguem o
tipo `Point`: aplicações JavaScript devem converter/validar dados externos
antes de chamar a API. A CLI já interpreta entradas textuais de forma estrita.

Fases planejadas como interface visual ficam fora do escopo desta versão.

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
import { GridBoard } from './src/index';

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
sem JSON. O arquivo original permanece intacto; a CLI não grava arquivos.

### Medir a área acessível

Rode `node dist/index.js --area mapa.txt` para contar as células alcançáveis
a partir de `S` (ou `B`), incluindo o próprio início. A busca anda apenas nas
quatro direções ortogonais e não modifica o mapa. Por exemplo, para um
arquivo com `S.G#.`, o resultado é `{"reachableCells":3}`: a parede
separa a última célula. Mesmo se o objetivo estiver isolado, a contagem
ainda descreve a área acessível. Use `--check` para testar se o objetivo
é alcançável e saber o número mínimo de movimentos.

## Pacote local e rollback

Na cópia de desenvolvimento:

```bash
npm ci
npm test
npm run test:package
npm pack
```

O último comando cria `puzzle-adventure-ts-1.0.1.tgz` após compilar, sem publicar
no npm. Em um diretório consumidor separado (com `package.json`):

```bash
npm install --ignore-scripts /caminho/puzzle-adventure-ts-1.0.1.tgz
npx --no-install puzzle-adventure --check mapa.txt
```

O pacote local fornece o JavaScript executável, as declarações TypeScript e
material de consulta do código. O teste de empacotamento cria dois arquivos
com SHA-256 idêntico no mesmo ambiente, instala um deles com npm em modo offline, compila um consumidor TypeScript independente e executa a CLI instalada.
Para reconstruir e retestar, mantenha uma cópia do repositório com seu
`package-lock.json`. Para rollback, instale novamente o arquivo validado
da versão anterior ou reconstrua sua revisão Git específica. Não há migração de dados.

```ts
import { GridBoard, type Point } from 'puzzle-adventure-ts';

const board = new GridBoard(3, 3);
const start: Point = { x: 0, y: 0 };
board.setObstacle(1, 1);
console.log(board.findPath(start, { x: 2, y: 2 })?.length); // 5 células
```

**Segurança e privacidade.** O arquivo indicado é lido sem escrita, somente se
o descritor aberto representar um arquivo regular. Links simbólicos explicitamente
indicados para arquivos regulares são aceitos. Em POSIX, a abertura não bloqueante
impede espera por escritor caso uma troca de arquivo resulte em FIFO (pipe nomeado).
As mensagens de erro não incluem nome do arquivo nem conteúdo. Não há servidor,
telemetria ou acesso à rede na aplicação. Evite processar um mapa enquanto outro
programa o modifica: a leitura não oferece uma transação ou snapshot do sistema de arquivos.

**Licença e distribuição.** O repositório não contém licença autoral explícita.
O manifesto é privado para prevenir publicação acidental; o tarball é para
validação local do proprietário, não uma autorização de redistribuição comercial.
As dependências de desenvolvimento fixadas no lockfile são TypeScript 5.9.3
(Apache-2.0), @types/node 20.19.43 (MIT) e undici-types 6.21.0 (MIT);
nenhuma é incluída no pacote executável.

### Desempenho medido

Linux x86_64, AMD EPYC 9V74, Node.js 24.24.0; grade aberta quadrada,
busca entre cantos, um aquecimento por operação e mediana de cinco chamadas
em processo. Valores observados em milissegundos, não garantias de SLA:

| Células | Caminho mínimo | Área conectada |
| ---: | ---: | ---: |
| 100 | 0,066 | 0,073 |
| 10.000 | 1,336 | 1,227 |
| 1.000.000 | 24,941 | 23,133 |

A CLI aceita apenas 10.000 células/30.000 bytes; a grade de 1 milhão
é destinada à biblioteca. Essas medições não incluem leitura de disco nem
inicialização do processo. Não há interface web, logo testes de navegador
não são aplicáveis.

## Validação e manutenção

Consulte o [guia técnico de validação](docs/GUIA_DE_VALIDACAO.md) antes de alterar o código: ele reúne os comandos, casos de regressão e limites atuais do projeto.

## Código e roteiro de estudo

Como evitar repetir uma posição durante a busca e o que isso muda na complexidade? O [guia de engenharia reversa](docs/ENGENHARIA_REVERSA.md) reúne o mapa dos módulos e uma pergunta técnica baseada no projeto.

Mantido por [João Junior](https://github.com/juniordev830).
