# Especificação Técnica: Marble World Cup (Phaser 3 + Vite + Poki SDK)

> **Instrução para o Agente de IA:** Este documento contém a arquitetura completa e exata do jogo. Segue cada secção rigorosamente. Não uses assets externos (imagens PNG/JPG ou ficheiros MP3/WAV); gera todas as texturas graficamente usando `Phaser.GameObjects.Graphics` e todos os sons proceduralmente usando a **Web Audio API** nativa do navegador. Isso garante zero erros de carregamento e peso final abaixo de 500 KB.

---

## 1. Stack Tecnológica e Estrutura de Ficheiros

* **Motor:** Phaser 3 (Arcade Physics, sem gravidade).
* **Bundler:** Vite (Vanilla JavaScript, ES Modules).
* **Resolução Base:** `800x600` (Landscape, escalável com `Phaser.Scale.FIT` e `Phaser.Scale.CENTER_BOTH`).
* **Persistência:** `localStorage` (chave: `'marble_wc_save_v1'`).

### Estrutura Exata de Pastas a Criar em `src/`

```text
index.html
src/
├── main.js                  # Configuração do Phaser e inicialização do Poki SDK
├── config/
│   └── countries.js         # Dados dos 32 países (nome, código, cores para bandeira procedural)
├── utils/
│   ├── SoundManager.js      # Sintetizador de som procedural (Web Audio API)
│   ├── TextureGenerator.js  # Gerador de texturas (bandeiras redondas, armas, corações, partículas)
│   ├── BracketManager.js    # Gera e atualiza a bracket do Mundial (32 seleções, 5 rondas)
│   └── StorageManager.js    # Gestão de moedas, upgrades, troféus e torneio/bracket no localStorage
└── scenes/
    ├── BootScene.js         # Gera todas as texturas e inicia o Poki SDK
    ├── MenuScene.js         # Ecrã inicial (escolha de modo: Casual 1v1 / World Cup)
    ├── CasualModeScene.js   # Escolha de modo casual (1P vs IA ou 2P)
    ├── CasualTeamSelectScene.js # Escolha de marbles no casual
    ├── CountrySelectScene.js # Seleção de país do Mundial (setas < >) + Iniciar/Continuar
    ├── BracketScene.js      # Visualização da bracket do Mundial e avanço para o próximo jogo
    ├── TournamentScene.js   # Loja de upgrades (perks) e botão "Lutar!"
    └── ArenaScene.js        # Combate principal na arena (física, pickups, HP, IA, HUD)
```

---

## 2. Configuração Base (`index.html` e `src/main.js`)

### `index.html`

Garantir margens a zero, fundo escuro (`#0f172a`), prevenção de scroll/zoom em mobile e inclusão do SDK do Poki:

```html
<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Marble World Cup</title>
  <script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    body { background-color: #0f172a; overflow: hidden; display: flex; justify-content: center; align-items: center; height: 100vh; }
  </style>
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

### `src/main.js`

```javascript
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { CasualModeScene } from './scenes/CasualModeScene.js';
import { CasualTeamSelectScene } from './scenes/CasualTeamSelectScene.js';
import { CountrySelectScene } from './scenes/CountrySelectScene.js';
import { BracketScene } from './scenes/BracketScene.js';
import { TournamentScene } from './scenes/TournamentScene.js';
import { ArenaScene } from './scenes/ArenaScene.js';

const config = {
  type: Phaser.AUTO,
  width: 800,
  height: 600,
  parent: 'app',
  backgroundColor: '#0f172a',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false
    }
  },
  scene: [BootScene, MenuScene, CasualModeScene, CasualTeamSelectScene, CountrySelectScene, BracketScene, TournamentScene, ArenaScene]
};

new Phaser.Game(config);
```

---

## 3. Dados dos 32 Países (`src/config/countries.js`)

Exportar um array `COUNTRIES` com exatamente 32 objetos. Cada objeto deve ter:

* `id`: string única (ex: `'PT'`, `'BR'`, `'AR'`, `'FR'`, `'ES'`, `'DE'`, `'IT'`, `'EN'`, `'NL'`, `'BE'`, `'HR'`, `'UA'`, `'PL'`, `'TR'`, `'US'`, `'MX'`, `'CA'`, `'CO'`, `'UY'`, `'CL'`, `'JP'`, `'KR'`, `'SA'`, `'IN'`, `'ID'`, `'AU'`, `'MA'`, `'EG'`, `'NG'`, `'SN'`, `'CM'`, `'ZA'`).
* `name`: Nome curto em inglês ou português (ex: `'PORTUGAL'`, `'BRAZIL'`, `'ARGENTINA'`, etc.).
* `type`: Tipo de padrão da bandeira para o gerador procedural desenhar:
  * `'vertical'`: 3 faixas verticais (ex: França, Itália, Bélgica, Nigéria).
  * `'vertical_2'`: 2 faixas verticais desiguais (ex: Portugal: 40% verde `#006600`, 60% vermelho `#FF0000`, círculo amarelo `#FFCC00` no meio).
  * `'horizontal'`: 3 faixas horizontais (ex: Alemanha, Países Baixos, Argentina, Colômbia, Egito, Índia).
  * `'horizontal_2'`: 2 faixas horizontais (ex: Ucrânia, Polónia, Indonésia).
  * `'brazil'`: Fundo verde `#009c3b`, losango amarelo `#ffdf00`, círculo azul `#002776`.
  * `'cross'`: Fundo vermelho/azul com cruz (ex: Inglaterra, Suíça/Outros).
  * `'circle'`: Fundo branco/vermelho com círculo central (ex: Japão `#FFFFFF` com bola `#BC002D`, Coreia do Sul).
  * `'stripes'`: Fundo com listras e canto (ex: EUA, Uruguai, Chile).
* `colors`: Array com 2 ou 3 cores hexadecimais (ex: `[0x006600, 0xff0000, 0xffcc00]`).
* `primaryColor`: Cor principal em hex (para rastos e partículas de explosão).

---

## 4. Gerador de Texturas Procedurais (`src/utils/TextureGenerator.js`)

Criar uma classe estática `TextureGenerator.generateAll(scene)` chamada na `BootScene`:

1. **Bandeiras Redondas (`flag_${country.id}`):**
   * Tamanho: `64x64` pixels (Raio = `32`).
   * Desenhar as faixas/formas correspondentes ao `country.type` dentro de um círculo usando `graphics.createGeometryMask()` (ou desenhando num renderTexture circular) para que a bandeira seja perfeitamente redonda.
   * Adicionar uma borda branca/cinza clara de `2px` (`0xffffff`, alpha `0.8`) e um ligeiro brilho no topo esquerdo (círculo branco com alpha `0.25`) para dar aspeto de berlinde (marble) 3D.
2. **Pickups da Arena (`40x40` pixels):**
   * `pickup_sword`: Círculo azul-ciano brilhante (`0x00f5d4`) com ícone de lâmina/espada branca no centro.
   * `pickup_heart`: Ícone do coração vermelho (`assets/heart.png`, sem "+") centrado em `40x40`, sem círculo de fundo.
   * `pickup_shield`: Ícone do escudo azul (`assets/shield_blue.png`, fundo transparente) centrado em `40x40`, sem círculo de fundo.
   * `pickup_giant`: Círculo roxo (`0x9b5de5`) com setas a apontar para fora.
3. **Armas Equipadas (Anéis que giram à volta do Marble):**
   * `ring_blades`: Textura `96x96` transparente com 4 triângulos cinza-metálico/ciano (`0x00f5d4`) apontados para fora nas 4 direções (Norte, Sul, Este, Oeste).
   * `ring_shield`: Textura `84x84` transparente com um anel azul (`0x3b82f6`, espessura `4px`, alpha `0.9`) e um selo com o ícone do escudo azul no canto superior direito.
4. **Partícula (`particle`):**
   * Círculo branco sólido de `8x8` pixels (permite usar `.setTint(...)` dinamicamente).

---

## 5. Sintetizador de Áudio (`src/utils/SoundManager.js`)

Usar `window.AudioContext || window.webkitAudioContext`. Criar métodos simples e curtos sem ficheiros externos:

* `playBounce()`: Onda `'sine'`, frequência de `180Hz` a cair para `90Hz` em `0.08s`.
* `playHit(isCritical)`: Onda `'sawtooth'` ou `'square'`, frequência `120Hz` a cair para `40Hz` em `0.15s` (mais grave e alto se `isCritical === true`).
* `playPickup(type)`: Onda `'triangle'`, duas notas rápidas ascendentes (`440Hz` -> `660Hz` para arma; `523Hz` -> `784Hz` para coração).
* `playExplosion()`: Ruído branco filtrado ou onda `'sawtooth'` de `100Hz` a `20Hz` durante `0.4s`.
* `playWin()`: Acorde ascendente (`523Hz`, `659Hz`, `784Hz`, `1046Hz`).
* *Nota:* Respeitar um booleano `this.muted` guardável no `localStorage`.

---

## 6. Persistência e Upgrades (`src/utils/StorageManager.js`)

Guardar e carregar um objeto JSON no `localStorage`:

```javascript
const DEFAULT_SAVE = {
  coins: 100,
  worldCupsWon: 0,
  selectedCountryId: 'PT',
  upgrades: {
    maxHp: 1,      // Nível 1 a 10 (+1 coração por nível; base 5 corações)
    speed: 1,      // Nível 1 a 10 (+5 velocidade por nível)
    weaponTime: 1, // Nível 1 a 10 (+0.4s duração do Escudo por nível)
    damage: 1      // Nível 1 a 10 (+0.5 coração de dano base por nível)
  },
  tournament: null // Guarda o estado do torneio atual (ronda, adversários)
};
```

* **Fórmula de Custo de Upgrade:** `Math.floor(50 * Math.pow(1.4, currentLevel - 1))`.

---

## 7. Fluxo das Cenas (Scenes)

### Cena 1: `BootScene.js`

1. Inicializar o Poki SDK de forma segura:

   ```javascript
   if (window.PokiSDK) {
     PokiSDK.init().then(() => {
       PokiSDK.gameLoadingFinished();
     }).catch(() => {});
   }
   ```
2. Chamar `TextureGenerator.generateAll(this)`.
3. Iniciar imediatamente `this.scene.start('MenuScene')`.

### Cena 2: `MenuScene.js`

* **Fundo:** imagem `arena_bg` (`assets/bg/arena_bg.webp`, arena circular com multidão, holofotes, estandartes e chão em estrela) em modo cover no ecrã 800x600 (`UiHelper.createArenaBackground`), com véu escuro por cima para legibilidade e atrás de toda a UI. O mesmo asset é o fundo de todas as cenas do jogo (menu, seleção, bracket, loja e arena).
* **Título:** emblema `menu_logo` (`assets/menu/marble_fight_logo.webp`, "MARBLE FIGHT") no topo central, com entrada suave (fade + escala) e flutuação idle; não sobrepõe a barra superior nem os cartões.
* **Contador Global:** Mostrar `"🏆 Mundiais: X"` e o saldo de moedas num pill com o ícone `coin` (`assets/ui/coin.webp`, 128x128 com alfa, recortado do asset original) + valor. O mesmo asset é usado no HUD de todas as cenas, na loja (`TournamentScene`), nos botões de recompensa e no pill de vitória (`ArenaScene`). Ao receber moedas ou atualizar o saldo, o ícone faz pop/bounce e aparece um `"+N"` flutuante (`UiHelper.createCoinPill`, `UiHelper.popCoin`, `UiHelper.floatCoinGain`).
* **Cartões de Modo:** `CASUAL 1v1`, `WORLD CUP` (abre `CountrySelectScene`) e `BATTLE ROYALE` (placeholder "em breve"). O botão principal `JOGAR` do cartão WORLD CUP usa o asset `menu_btn_jogar` (`assets/menu/btn_jogar.webp`), com hover (escala + brilho) e pressed (compressão para baixo), mantendo o clique no cartão.
* **Pré-carregamento:** o fundo `arena_bg` (`assets/bg/`), os assets do menu (`assets/menu/`) e o asset de UI `coin` (`assets/ui/`) são carregados em `BootScene.preload()` antes de `MenuScene` ser iniciada.

### Cena 2b: `CountrySelectScene.js`

* **Seleção de País:** 32 marbles (`marble_<id>`), navegação com setas esquerda/direita (`<` / `>`), nome do país e contador `X / 32`.
* **Botão Principal:** `"INICIAR MUNDIAL"` (ou `"NOVO MUNDIAL"` + `"CONTINUAR (FASE)"` se existir torneio guardado). Ao iniciar:
  * Gera um novo torneio no `StorageManager` com **5 rondas** (16-avos, Oitavos, Quartos, Meias-Finais, Final), sorteando 5 adversários aleatórios diferentes do país do jogador.
  * Gera a bracket completa de 32 seleções com `BracketManager.createBracket(playerId, opponents, 0)` e guarda-a em `save.tournament.bracket`.
  * Vai para `BracketScene`.

### Cena 3: `BracketScene.js`

* **Estrutura:** o fundo é a arena circular `arena_bg` em modo cover com véu escuro (alpha 0.58). A bracket é desenhada em código: 16 equipas de cada lado (16 avos → oitavos → quartos → meias), cabeçalhos de ronda sobre cada coluna, troféu (`🏆`) num painel central e a final numa única caixa de 2 linhas logo abaixo. Não existe jogo de 3.º/4.º lugar. Os cartões, countryballs, códigos de 3 letras e caixas de resultado usam coordenadas-fonte de uma grelha 1344x756 convertidas para o ecrã (`S = 800 / 1344`, `BRACKET_Y = 50`), pelo que acompanham qualquer redimensionamento sem desalinhar. O painel inferior opaco começa abaixo dos slots e recebe a linha de estado e os botões.
* **Mapeamento:** 16 avos = partidas 0..7 (esquerda) e 8..15 (direita); oitavos = 0..3 / 4..7; quartos = 0..1 / 2..3; meias = 0 (esquerda) e 1 (direita); final = partida 0 na caixa central (2 equipas, abaixo do troféu).
* **Estados:** jogo do jogador na ronda atual com moldura dourada pulsante e anel no countryball; vencedor com `✓` verde; perdedor esbatido com `✕`; por decidir com `–`; slots de rondas futuras com placeholders; campeão (se a final estiver decidida) na linha de estado. Linha de estado: `RONDA X/5 · FASE · PRÓXIMO JOGO: PAÍS VS ADVERSÁRIO`. Os botões (`MELHORIAS`, `PRÓXIMO JOGO`, `← VOLTAR`) ficam fora da área da bracket e do troféu.
* **Botões:** `"⚔️ PRÓXIMO JOGO"` → `ArenaScene` (Mundial, `{ isCasual: false }`); `"🛠️ MELHORIAS"` → `TournamentScene`; `"← VOLTAR"` → `CountrySelectScene`.
* **BracketManager:** `resolveRound` decide as partidas da ronda (o jogador vence o seu jogo; os adversários das rondas futuras vencem os seus; os restantes são decididos de forma determinística) e `fillNextRound` preenche a ronda seguinte com os vencedores. `recordPlayerWin` é chamado em `showVictory` antes de `round += 1`. `normalizeBracket` reconstrói a bracket (pré-simulando as rondas já passadas) para saves antigos sem bracket.

### Cena 4: `TournamentScene.js`

* **Loja de Upgrades / Perks:** Cartões de `❤️ Vida Máx`, `⚡ Velocidade`, `⚔️ Dano`, `⏱️ Duração Arma`, botão de moedas grátis e `"⚔️ LUTAR!"` (→ `ArenaScene`, `{ isCasual: false }`); `"← VOLTAR"` → `BracketScene`.
* **Painel de Upgrades (4 Cartões horizontais na parte inferior-média):**
  1. `❤️ Vida Máx` (Nível X, total de corações: ex.: `5 → 6 corações`, ou `14 corações (máx.)` no nível 10) - Botão comprar (ícone `coin` + custo)
  2. `⚡ Velocidade` (Nível X) - Botão comprar (ícone `coin` + custo)
  3. `⚔️ Dano` (Nível X) - Botão comprar (ícone `coin` + custo)
  4. `⏱️ Duração Arma` (Nível X) - Botão comprar (ícone `coin` + custo)
* **Botão Extra (Monetização Poki):** `"+100 Moedas Grátis"` com o ícone `coin` (chama `PokiSDK.rewardedBreak()`); ao receber, a cena reinicia com o saldo atualizado, o ícone do pill de moedas faz pop/bounce e aparece `"+100"` flutuante.
* **Botão Jogar:** `"LUTAR!"` (grande, centrado em baixo). Inicia `ArenaScene`.

---

## 8. Mecânicas Detalhadas de Combate (`src/scenes/ArenaScene.js`)

Esta é a cena mais importante do jogo. Deve replicar o caos divertido e satisfatório dos vídeos de *Marble Wars*.

### A) Layout da Arena e HUD

* **HUD Superior (`y: 0` a `y: 80`):**
  * Esquerda: Bandeira pequena do Jogador + Nome + Linha de corações (`assets/heart.png?v=2`, alinhada à esquerda, largura máxima `228px`): cada célula mostra o coração cheio, meio coração (metade esquerda) ou vazio (silhueta escura do mesmo ícone).
  * Centro: Temporizador de contagem decrescente (`45` segundos) + Nome da Ronda (ex: `QUARTOS`).
  * Direita: Bandeira pequena do Adversário + Nome + Linha de corações espelhada (alinhada à direita, largura máxima `228px`).
  * Tamanho dos corações: `max(12, min(24, floor((228 - (N - 1) * 2) / N)))` px, com `gap = 2px`; `N` = total de corações do lado (5 no nível 1, 14 no nível 10).
* **Área de Combate (`x: 50` a `750`, `y: 90` a `570`):**
  * Definir `this.physics.world.setBounds(50, 90, 700, 480)`.
  * Campo de jogo desenhado sobre o fundo `arena_bg` (com véu alpha 0.32): painel translúcido escuro com cantos arredondados e moldura néon azul de `3px` (sem grelha).

### B) Física e Atributos das Bolas (Marbles)

* **Raio base:** `28px` (`setCircle(28)`).
* **Atributos do Jogador (calculados com base nos upgrades):**
  * `maxHp = 5 + (levelMaxHp - 1)` corações (nível 1 = 5; nível 10 = 14)
  * `maxSpeed = 260 + (levelSpeed - 1) * 5`
  * `baseDamage = 1 + (levelDamage - 1) * 0.5` corações (nível 1 = 1; nível 10 = 5.5)
  * `weaponDuration = 4000 + (levelWeaponTime - 1) * 400` (em ms, duração do Escudo)
* **Atributos do Adversário (escalam conforme a ronda 1 a 5):**
  * Ronda 1: `maxHp: 5` corações, `maxSpeed: 205`, `baseDamage: 0.5` coração
  * Ronda 2: `maxHp: 7` corações, `maxSpeed: 218`, `baseDamage: 0.5` coração
  * Ronda 3: `maxHp: 9` corações, `maxSpeed: 230`, `baseDamage: 1` coração
  * Ronda 4: `maxHp: 11` corações, `maxSpeed: 242`, `baseDamage: 1` coração
  * Ronda 5 (Final): `maxHp: 13` corações, `maxSpeed: 255`, `baseDamage: 1.5` corações
* **Propriedades Físicas (Ambos):**
  * `setCollideWorldBounds(true)`
  * `setBounce(0.95)` (quica bastante nas paredes, estilo pinball/marble).
  * `setMaxVelocity(550)`
  * `setDamping(true)` e `setDrag(0.985)` (mantém o embalo mas permite controlo).

### C) Controlos do Jogador (Desktop + Mobile)

1. **Teclado:** No 1Player vs IA, Setas ou `WASD` controlam o Jogador 1. No 1v1 (2 Players), o Jogador 1 usa exclusivamente `WASD` e o Jogador 2 usa exclusivamente as Setas (cima, baixo, esquerda, direita).
2. **Rato / Ecrã Tátil (Joystick Dinâmico ou Puxar):**
   * Ao tocar/clicar e arrastar em qualquer ponto do ecrã, calcular o vetor entre o ponto inicial do toque e a posição atual do dedo/rato e aplicar aceleração proporcional na bola do jogador. Desenhar um pequeno indicador visual do toque enquanto pressionado.

### D) Inteligência Artificial (IA) do Adversário

* A cada `200ms` (timer), a IA decide o seu alvo:
  * **Prioridade 1:** Se existir algum *pickup* ativo na arena e a distância for menor que `350px`, acelera na direção do *pickup* (especialmente se o HP da IA estiver abaixo de 50% e houver um coração).
  * **Prioridade 2:** Se a IA tiver uma arma equipada (`hasSword`), persegue diretamente o jogador à velocidade máxima.
  * **Prioridade 3:** Se o jogador tiver uma arma equipada e a IA não tiver, a IA tenta fugir na direção oposta ao jogador.
  * **Padrão:** Move-se na direção do jogador com um pequeno desvio aleatório (`±30 graus`) para criar ressaltos imprevisíveis nas paredes.

### E) Sistema de Pickups (O Coração da Jogabilidade)

* A cada `3.0 segundos` (se houver menos de 3 pickups no mapa), fazer spawn de um pickup numa posição aleatória dentro da arena (longe das bordas).
* Probabilidades de spawn (implementadas): 30% Coração, 25% AK-47, 20% Escudo, 25% Granada.
  * **Coração (`pickup_heart`):** Cura imediatamente `30% dos corações máximos`, arredondado a meio coração (mínimo `0.5`, sem ultrapassar `maxHp`), e mostra o valor curado (ex.: `+1.5`); com HP cheio mostra `HP CHEIO`. Exemplos: 5 corações = `+1.5`; 7 = `+2`; 8 = `+2.5`; 14 = `+4`.
  * **AK-47 (`pickup_ak47`):** Rajada de `5 tiros` com intervalo de `110ms`; cada bala viaja a `1.8x` a velocidade máxima do disparador e causa `0.5 coração` (rajada completa = `2.5` corações). O Escudo bloqueia e reflete `0.5` coração por bala.
  * **Escudo (`pickup_shield`):** Equipa `ring_shield` durante `4 segundos` base (até `7.6s` com o upgrade Duração Arma). Bloqueia corpo a corpo, balas da AK-47 e granada, e reflete `50%` do dano ao atacante (arredondado a meio coração, mínimo `0.5`).
  * **Granada (`pickup_grenade`):** Lançada na direção do adversário a `1.2x` a velocidade máxima do lançador; detona ao tocar no adversário, nas paredes ou após `1.1s`. Causa `2 corações` num raio de `130px` e knockback de `210` durante `140ms`; com Escudo, reflete `1` coração ao lançador.
* *Nota:* Os pickups desaparecem após `8 segundos` se ninguém os apanhar (piscam nos últimos 2 segundos).

### F) Sistema de Colisão, Dano e *Game Feel* ("Juice")

Quando `player` e `enemy` colidem (`this.physics.add.collider`):

1. **Cooldown de Dano:** Cada bola só pode causar dano à outra a cada `350ms` (evita que fiquem presas e morram num único frame).
2. **Cálculo de Dano (em corações, múltiplos de `0.5`):**
   * Quem tiver maior velocidade no momento do impacto causa `baseDamage` ao mais lento (se o alvo não tiver Escudo).
   * Com Escudo no alvo, o ataque é bloqueado (`BLOQUEADO`) e o atacante recebe `max(0.5, roundHalf(baseDamage * 0.5))` corações.
3. **Efeitos Visuais e Táteis Obrigatórios no Impacto:**
   * **Texto Flutuante de Dano:** Criar texto (ex: `"-1"`, `"-0.5"`, `"-1.5"`) na posição do impacto que sobe `40px` e desaparece (`alpha: 0`) em `600ms`.
   * **Flash Branco:** Pintar a bola que sofreu dano de branco/vermelho (`setTint(0xff0000)`) durante `100ms` e depois `clearTint()`.
   * **Partículas:** Emitir 12 partículas com as cores do país atingido.
   * **Camera Shake:** `this.cameras.main.shake(100, 0.012)` (mais forte se for golpe de espada).
   * **Hitstop (Micro-pausa):** Se for um golpe com Espada, pausar a física durante `45ms` (`this.physics.world.pause()` -> `setTimeout` -> `resume()`) para dar sensação de impacto pesado.

### G) Condições de Fim de Partida e Poki SDK

* **Vitória:** HP do adversário chega a `0` (ou se o tempo de `45s` acabar, vence quem tiver maior percentagem de HP).
  * Explosão de partículas com as cores do adversário.
  * Pausa o gameplay (`PokiSDK.gameplayStop()`).
  * Mostra painel de Vitória: pill com o ícone `coin` + `"+50 Moedas Ganhas"` (ou `"+300 Moedas Ganhas"` na final) com pop/bounce, e botão `"Duplicar Moedas (+50)"` com ícone da moeda (via `PokiSDK.rewardedBreak()`); ao duplicar, o pill atualiza para `"+100 Moedas Ganhas"` (ou `"+350"`) com novo pop e `"+50"` flutuante. Ao avançar para `BracketScene` ou voltar ao menu, o pill de moedas do HUD faz pop/bounce e mostra `"+N"` flutuante.
  * Regista a vitória na bracket (`BracketManager.recordPlayerWin`), avança para a próxima ronda do torneio e o botão `"PRÓXIMA RONDA"` abre `BracketScene` com a bracket atualizada. Se venceu a Ronda 5 (Final), incrementa `worldCupsWon`, dá `+250 Moedas` de bónus, limpa `save.tournament` e mostra ecrã de **CAMPEÃO DO MUNDO** com confetis; `"VOLTAR AO MENU"` regressa à `MenuScene`.
* **Derrota:** HP do jogador chega a `0` (ou perde no fim do tempo).
  * Pausa o gameplay (`PokiSDK.gameplayStop()`).
  * Termina o Mundial atual e limpa todo o estado do run (`StorageManager.failTournament`: `save.tournament = null`), sem tocar em moedas, upgrades, país selecionado, `worldCupsWon` nem definições globais (som, controlos, idioma). Não avança de ronda nem guarda vitórias desse Mundial.
  * Mostra painel de **FIM DE JOGO** (`ELIMINADO DO MUNDIAL`) com duas opções:
    1. `"🔄 RECOMEÇAR MUNDIAL"` -> Cria um novo torneio do zero para o mesmo país (ronda 0, novos adversários e nova bracket) e inicia logo o primeiro jogo (`ArenaScene`).
    2. `"Voltar ao Menu"` -> Regressa imediatamente à `MenuScene`. O Mundial anterior já foi limpo; ao voltar ao World Cup começa um novo Mundial.

---

## 9. Checklist de Boas Práticas para o Poki

1. Chamar `PokiSDK.gameplayStart()` sempre que uma partida na `ArenaScene` começa.
2. Chamar `PokiSDK.gameplayStop()` sempre que a partida termina (vitória ou derrota) antes de mostrar botões de menu/loja.
3. Silenciar o `SoundManager` automaticamente durante qualquer chamada a `PokiSDK.commercialBreak()` ou `PokiSDK.rewardedBreak()`, reativando o som quando a Promise do anúncio resolver.
4. Garantir que o jogo nunca bloqueia se `window.PokiSDK` for `undefined` (para funcionar perfeitamente em `localhost`).