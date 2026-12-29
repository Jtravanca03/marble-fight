import Phaser from 'phaser';
import { applyToScene, getRenderScale } from './DisplayScale.js';
import { drawBitmapText } from './BitmapFont.js';

export const UI_THEME = {
  fontFamily: '"Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif',
  colors: {
    bgMain: 0x0b1120,
    bgPanel: 0x131d31,
    bgPanelElevated: 0x1a2740,
    bgInset: 0x0f172a,
    borderSubtle: 0x2a3b57,
    borderMuted: 0x475569,
    overlay: 0x020617,
    primary: 0x10b981,
    primaryHover: 0x34d399,
    primaryPressed: 0x059669,
    secondary: 0x3b82f6,
    secondaryHover: 0x60a5fa,
    secondaryPressed: 0x2563eb,
    gold: 0xfbbf24,
    amber: 0xf59e0b,
    amberHover: 0xfbbf24,
    amberPressed: 0xd97706,
    purple: 0x8b5cf6,
    purpleHover: 0xa78bfa,
    purplePressed: 0x7c3aed,
    danger: 0xef4444,
    neutral: 0x334155,
    neutralHover: 0x475569,
    neutralPressed: 0x1e293b,
    disabledBg: 0x1e293b,
    disabledBorder: 0x334155
  },
  text: {
    primary: '#f8fafc',
    secondary: '#cbd5e1',
    muted: '#94a3b8',
    dim: '#64748b',
    gold: '#fbbf24',
    emerald: '#6ee7b7',
    danger: '#fca5a5'
  }
};

const COLOR_VARIANTS = {
  [UI_THEME.colors.primary]: {
    base: UI_THEME.colors.primary,
    hover: UI_THEME.colors.primaryHover,
    pressed: UI_THEME.colors.primaryPressed,
    border: 0xa7f3d0
  },
  [UI_THEME.colors.secondary]: {
    base: UI_THEME.colors.secondary,
    hover: UI_THEME.colors.secondaryHover,
    pressed: UI_THEME.colors.secondaryPressed,
    border: 0xbfdbfe
  },
  [UI_THEME.colors.purple]: {
    base: UI_THEME.colors.purple,
    hover: UI_THEME.colors.purpleHover,
    pressed: UI_THEME.colors.purplePressed,
    border: 0xddd6fe
  },
  [UI_THEME.colors.amber]: {
    base: UI_THEME.colors.amber,
    hover: UI_THEME.colors.amberHover,
    pressed: UI_THEME.colors.amberPressed,
    border: 0xfde68a
  },
  [UI_THEME.colors.neutral]: {
    base: UI_THEME.colors.neutral,
    hover: UI_THEME.colors.neutralHover,
    pressed: UI_THEME.colors.neutralPressed,
    border: 0x94a3b8
  }
};

export class UiHelper {
  static initNavigation(scene) {
    scene._isTransitioning = false;
    // Câmara com zoom = escala de renderização real (coordenadas lógicas 800x600)
    applyToScene(scene);
  }

  static navigateTo(scene, targetScene, data) {
    if (!scene || scene._isTransitioning || !scene.scene.isActive()) {
      return false;
    }
    scene._isTransitioning = true;
    scene.scene.start(targetScene, data);
    return true;
  }

  static textStyle(overrides = {}) {
    return {
      fontFamily: UI_THEME.fontFamily,
      color: UI_THEME.text.primary,
      resolution: getRenderScale(),
      padding: { x: 4, y: 2 },
      ...overrides
    };
  }

  static drawRoundedPanel(scene, x, y, width, height, options = {}) {
    const {
      fill = UI_THEME.colors.bgPanel,
      fillAlpha = 1,
      stroke = UI_THEME.colors.borderSubtle,
      strokeAlpha = 1,
      strokeWidth = 2,
      radius = 14,
      shadow = true,
      depth = 0
    } = options;

    const graphics = scene.add.graphics().setDepth(depth);
    const left = x - width / 2;
    const top = y - height / 2;

    if (shadow) {
      graphics.fillStyle(0x020617, 0.45);
      graphics.fillRoundedRect(left, top + 5, width, height, radius);
    }

    graphics.fillStyle(fill, fillAlpha);
    graphics.fillRoundedRect(left, top, width, height, radius);

    if (strokeWidth > 0) {
      graphics.lineStyle(strokeWidth, stroke, strokeAlpha);
      graphics.strokeRoundedRect(left, top, width, height, radius);
    }

    return graphics;
  }

  // Fundo único do jogo: arena circular (asset 'arena_bg') em modo cover no ecrã 800x600
  // Coloca um retângulo base e um véu escuro opcional, tudo atrás da jogabilidade e da UI
  static createArenaBackground(scene, options = {}) {
    const {
      veilAlpha = 0.5,
      veilColor = 0x020617,
      depth = -20
    } = options;
    scene.add.rectangle(400, 300, 800, 600, UI_THEME.colors.bgMain).setDepth(depth - 1);
    const bg = scene.add.image(400, 300, 'arena_bg').setDepth(depth);
    bg.setScale(Math.max(800 / bg.width, 600 / bg.height));
    if (veilAlpha > 0) {
      scene.add.rectangle(400, 300, 800, 600, veilColor, veilAlpha).setDepth(depth + 1);
    }
    return bg;
  }

  static createStatPill(scene, x, y, label, options = {}) {
    const {
      width = 160,
      height = 34,
      originX = 0,
      color = UI_THEME.text.gold,
      depth = 10
    } = options;

    const centerX = originX === 1 ? x - width / 2 : originX === 0 ? x + width / 2 : x;
    const container = scene.add.container(centerX, y).setDepth(depth);
    const bg = scene.add.graphics();
    bg.fillStyle(UI_THEME.colors.bgPanel, 0.95);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 10);
    bg.lineStyle(1.5, UI_THEME.colors.borderSubtle, 1);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 10);

    const text = scene.add.text(0, 0, label, this.textStyle({
      fontSize: '15px',
      fontStyle: 'bold',
      color
    })).setOrigin(0.5);

    container.add([bg, text]);
    container.labelText = text;
    return container;
  }

  // Ícone de UI genérico (moeda, troféu): escala proporcional em qualquer resolução
  static createUiIcon(scene, x, y, textureKey, size = 24, depth = 10) {
    const icon = scene.add.image(x, y, textureKey).setDepth(depth);
    icon.setDisplaySize(size, size);
    icon.setData('coinBaseScale', icon.scaleX);
    icon.setData('iconBaseScale', icon.scaleX);
    icon.setData('coinIconSize', size);
    return icon;
  }

  // Ícone da moeda (asset 'coin')
  static createCoinIcon(scene, x, y, size = 24, depth = 10) {
    return this.createUiIcon(scene, x, y, 'coin', size, depth);
  }

  // Cápsula (pill) escura reutilizável: textura pill_dark.png (144x68, 2x) fatiada
  // em 3 partes na horizontal (caps de 34px na textura = 17px lógicos).
  // Renderizada a 2x e reduzida para 0.5 para ficar nítida em ecrãs de alta densidade.
  static createCapsule(scene, width = 126, height = 34, textureKey = 'ui_pill_dark') {
    const bg = scene.add.nineslice(0, 0, textureKey, undefined, width * 2, height * 2, 34, 34, 34, 34);
    bg.setOrigin(0.5);
    bg.setScale(0.5);
    return bg;
  }

  // Medalhão circular reutilizável (aro metálico + disco interior escuro).
  // O ícone interno é adicionado pelo chamador com medallion.add(...), centrado em (0,0).
  // Estado bloqueado: aro em tons de cinzento (medallion_ring_locked.png).
  static createMedallion(scene, x, y, options = {}) {
    const {
      size = 92,
      locked = false,
      depth = 0,
      ringTexture = 'ui_medallion',
      lockedRingTexture = 'ui_medallion_locked'
    } = options;

    const container = scene.add.container(x, y).setDepth(depth);
    let isLocked = locked;
    const ring = scene.add.image(0, 0, isLocked ? lockedRingTexture : ringTexture)
      .setDisplaySize(size, size);
    container.add(ring);
    container.ring = ring;
    container.medallionSize = size;
    // Permite desbloquear no futuro sem recriar o cartão (equivalente a remover .locked)
    container.setLocked = (nextLocked) => {
      isLocked = Boolean(nextLocked);
      ring.setTexture(isLocked ? lockedRingTexture : ringTexture);
      ring.setDisplaySize(size, size);
    };
    return container;
  }

  // Pill com ícone (moeda, troféu) + valor/rótulo; devolve icon, labelText, setLabel() e popIcon()
  static createIconPill(scene, x, y, textureKey, label, options = {}) {
    const {
      width = 126,
      height = 34,
      originX = 1,
      color = UI_THEME.text.gold,
      depth = 10,
      fontSize = '15px',
      labelFontSize = Math.max(10, Math.round(height * 0.4)),
      iconSize = Math.round(Math.min(26, height * 0.74))
    } = options;

    const centerX = originX === 1 ? x - width / 2 : originX === 0 ? x + width / 2 : x;
    const container = scene.add.container(centerX, y).setDepth(depth);
    // Cápsula escura cel-shaded em 9-slice: as pontas arredondadas não esticam
    // com larguras diferentes (WORLD CUPS vs moedas)
    const bg = this.createCapsule(scene, width, height);

    const icon = this.createUiIcon(scene, 0, 0, textureKey, iconSize, depth);
    // Valor/rótulo com a fonte bitmap 3D (números e contadores)
    const text = drawBitmapText(scene, 0, 0, label, {
      fontSize: labelFontSize,
      color,
      originX: 0,
      originY: 0.5,
      depth
    });

    const gap = 5;
    const layout = () => {
      const total = iconSize + gap + text.width;
      const startX = -total / 2;
      icon.setPosition(startX + iconSize / 2, 0);
      text.setPosition(startX + iconSize + gap, 0);
    };
    layout();

    container.add([bg, icon, text]);
    container.labelText = text;
    container.icon = icon;
    container.coinIcon = icon;
    container.setLabel = (nextLabel) => {
      text.setText(nextLabel);
      layout();
    };
    container.setCoinLabel = container.setLabel;
    container.popIcon = (popOptions) => UiHelper.popCoin(icon, popOptions);
    container.popCoin = container.popIcon;
    return container;
  }

  // Pill com o ícone da moeda + valor/rótulo
  static createCoinPill(scene, x, y, label, options = {}) {
    return this.createIconPill(scene, x, y, 'coin', label, options);
  }

  // Pop/bounce do ícone (ao receber moedas ou atualizar o saldo)
  static popCoin(icon, options = {}) {
    if (!icon || !icon.scene) return null;
    const base = icon.getData('coinBaseScale') || icon.getData('iconBaseScale') || icon.scaleX;
    if (icon._coinPopTween) icon._coinPopTween.stop();
    icon.setScale(base);
    icon.y = 0;
    const { intensity = 1.32, duration = 150, repeat = 1, delay = 0, lift = 0 } = options;
    const config = {
      targets: icon,
      scaleX: base * intensity,
      scaleY: base * intensity,
      duration,
      delay,
      yoyo: true,
      repeat,
      ease: 'Quad.easeOut'
    };
    if (lift) config.y = -lift;
    icon._coinPopTween = icon.scene.tweens.add(config);
    return icon._coinPopTween;
  }

  static floatCoinGain(scene, x, y, amount, depth = 21) {
    if (!scene || !amount) return null;
    const text = drawBitmapText(scene, x, y, `+${amount}`, {
      fontSize: 17,
      color: UI_THEME.text.gold,
      originX: 0.5,
      originY: 0.5,
      depth
    });
    scene.tweens.add({
      targets: text,
      y: y - 26,
      alpha: 0,
      duration: 850,
      delay: 90,
      ease: 'Cubic.easeOut',
      onComplete: () => text.destroy()
    });
    return text;
  }

  // Linha de corações estilo Minecraft para o HUD (cheio, meio coração e vazio)
  // Devolve { hearts, size, totalWidth, set(hp) } para atualizar o estado sem recriar imagens
  static createHeartRow(scene, options = {}) {
    const {
      maxHearts = 5,
      x = 0,
      y = 0,
      width = 228,
      align = 'left',
      gap = 2,
      maxSize = 24,
      depth = 6
    } = options;

    const hearts = Math.max(1, Math.floor(maxHearts));
    const size = Math.max(12, Math.min(maxSize, Math.floor((width - (hearts - 1) * gap) / hearts)));
    const totalWidth = hearts * size + (hearts - 1) * gap;
    const startX = align === 'right' ? x - totalWidth : x;
    const topY = y - size / 2;
    const source = scene.textures.get('heart').getSourceImage();
    const halfWidth = Math.round(source.width / 2);

    const cells = [];
    for (let i = 0; i < hearts; i += 1) {
      const left = startX + i * (size + gap);
      // Vazio: silhueta escura (tint) do mesmo ícone
      scene.add.image(left, topY, 'heart')
        .setOrigin(0, 0)
        .setDisplaySize(size, size)
        .setTint(0x64748b)
        .setAlpha(0.45)
        .setDepth(depth);
      // Meio coração: metade esquerda do ícone (recorte ancorado no canto superior esquerdo)
      const half = scene.add.image(left, topY, 'heart')
        .setOrigin(0, 0)
        .setDisplaySize(size, size)
        .setCrop(0, 0, halfWidth, source.height)
        .setVisible(false)
        .setDepth(depth + 1);
      // Cheio
      const full = scene.add.image(left, topY, 'heart')
        .setOrigin(0, 0)
        .setDisplaySize(size, size)
        .setVisible(false)
        .setDepth(depth + 1);
      cells.push({ full, half });
    }

    return {
      hearts,
      size,
      totalWidth,
      set(hp) {
        const value = Math.max(0, Number(hp) || 0);
        cells.forEach((cell, i) => {
          const remaining = value - i;
          cell.full.setVisible(remaining >= 1);
          cell.half.setVisible(remaining >= 0.5 && remaining < 1);
        });
      }
    };
  }

  static createButton(scene, x, y, label, color, callback, options = {}) {
    const {
      width = 260,
      height = 48,
      radius = 12,
      fontSize = '17px',
      depth = 0,
      disabled = false,
      onDisabledClick = null,
      onPointerDown = null,
      coinIcon = false
    } = options;

    const palette = COLOR_VARIANTS[color] || {
      base: color,
      hover: color,
      pressed: color,
      border: 0xffffff
    };

    const container = scene.add.container(x, y).setDepth(depth);
    // Keep hitArea stationary at scale=1 inside root container so hover/press scaling never shifts the hitbox
    const visualContainer = scene.add.container(0, 0);
    const gfx = scene.add.graphics();
    const text = scene.add.text(0, 0, label, this.textStyle({
      fontSize,
      fontStyle: 'bold',
      color: disabled ? UI_THEME.text.dim : UI_THEME.text.primary
    })).setOrigin(0.5);
    const coin = coinIcon
      ? this.createCoinIcon(scene, 0, 0, options.iconSize || Math.round(Math.min(24, Math.max(16, height * 0.5))), depth)
      : null;
    const hitArea = scene.add.rectangle(0, 0, width, height, 0x000000, 0);

    visualContainer.add([gfx, text]);
    if (coin) visualContainer.add(coin);

    // Com ícone da moeda, centra o conjunto ícone + texto dentro do botão
    const layoutContent = () => {
      if (!coin) return;
      const iconSize = coin.getData('coinIconSize') || coin.displayWidth;
      const gap = 5;
      const padX = 4; // padding horizontal de textStyle
      const total = iconSize + gap + Math.max(0, text.width - padX * 2);
      const startX = -total / 2;
      coin.setPosition(startX + iconSize / 2, 0);
      text.setOrigin(0, 0.5);
      text.setPosition(startX + iconSize + gap - padX, 0);
    };
    layoutContent();

    container.add([visualContainer, hitArea]);

    let isDisabled = disabled;
    let isHovered = false;
    let isPressed = false;

    const redraw = () => {
      gfx.clear();
      const halfW = width / 2;
      const halfH = height / 2;

      if (!isDisabled) {
        gfx.fillStyle(0x020617, isPressed ? 0.25 : 0.45);
        gfx.fillRoundedRect(-halfW, -halfH + (isPressed ? 2 : 4), width, height, radius);
      }

      const fill = isDisabled
        ? UI_THEME.colors.disabledBg
        : isPressed
          ? palette.pressed
          : isHovered
            ? palette.hover
            : palette.base;

      const border = isDisabled
        ? UI_THEME.colors.disabledBorder
        : isHovered
          ? 0xffffff
          : palette.border;

      const borderAlpha = isDisabled ? 0.8 : isHovered ? 0.95 : 0.6;

      gfx.fillStyle(fill, isDisabled ? 0.85 : 1);
      gfx.fillRoundedRect(-halfW, -halfH, width, height, radius);

      if (!isDisabled && !isPressed) {
        gfx.fillStyle(0xffffff, isHovered ? 0.16 : 0.1);
        gfx.fillRoundedRect(-halfW + 3, -halfH + 2, width - 6, Math.max(8, height * 0.34), Math.max(4, radius - 2));
      }

      gfx.lineStyle(2, border, borderAlpha);
      gfx.strokeRoundedRect(-halfW, -halfH, width, height, radius);
    };

    const syncVisual = () => {
      if (isDisabled) {
        visualContainer.setScale(1);
        visualContainer.y = 0;
      } else if (isPressed) {
        visualContainer.setScale(0.97);
        visualContainer.y = 2;
      } else if (isHovered) {
        visualContainer.setScale(1.03);
        visualContainer.y = 0;
      } else {
        visualContainer.setScale(1);
        visualContainer.y = 0;
      }
      redraw();
    };

    const applyCursor = () => {
      if (hitArea.input) {
        hitArea.input.cursor = isDisabled ? 'not-allowed' : 'pointer';
      }
    };

    const resetState = () => {
      isHovered = false;
      isPressed = false;
      syncVisual();
    };

    redraw();
    hitArea.setInteractive({ useHandCursor: !isDisabled });
    applyCursor();

    hitArea.on('pointerover', () => {
      isHovered = true;
      syncVisual();
    });

    hitArea.on('pointerout', () => {
      resetState();
    });

    hitArea.on('pointerdown', () => {
      if (scene._isTransitioning) return;
      if (isDisabled) {
        if (onDisabledClick) onDisabledClick(container);
        return;
      }
      isPressed = true;
      syncVisual();
      if (onPointerDown) onPointerDown(container);
    });

    hitArea.on('pointerup', (pointer) => {
      if (scene._isTransitioning) {
        resetState();
        return;
      }
      if (isDisabled || !isPressed) return;
      isPressed = false;
      if (pointer && pointer.wasTouch) {
        isHovered = false;
      }
      syncVisual();
      callback();
    });

    hitArea.on('pointerupoutside', () => {
      resetState();
    });

    const onGameOut = () => resetState();
    scene.input.on('gameout', onGameOut);
    container.once('destroy', () => {
      scene.input.off('gameout', onGameOut);
    });

    container.setButtonDisabled = (nextDisabled, nextLabel) => {
      isDisabled = nextDisabled;
      isPressed = false;
      isHovered = false;
      if (typeof nextLabel === 'string') {
        text.setText(nextLabel);
        layoutContent();
      }
      text.setColor(isDisabled ? UI_THEME.text.dim : UI_THEME.text.primary);
      applyCursor();
      syncVisual();
    };

    container.setLabel = (nextLabel) => {
      text.setText(nextLabel);
      layoutContent();
    };

    container.labelText = text;
    container.visualContainer = visualContainer;
    container.coinIcon = coin;
    return container;
  }

  // Botão com imagem pronta (START / BACK / PLAY / PAUSE): proporção do asset,
  // hover (amplia + brilho aditivo) e pressed (comprime + desce), sem mover a área de clique
  static createImageButton(scene, x, y, textureKey, callback, options = {}) {
    const {
      width = null,
      height = null,
      depth = 0,
      disabled = false,
      hoverScale = 1.05,
      pressScale = 0.96,
      onPointerDown = null,
      disabledTint = null,
      disabledAlpha = 0.45
    } = options;

    const container = scene.add.container(x, y).setDepth(depth);
    const visualContainer = scene.add.container(0, 0);
    const image = scene.add.image(0, 0, textureKey);
    // Mantém sempre a proporção do asset: largura define a altura, ou altura define a largura
    const naturalAspect = image.width / image.height;
    const displayWidth = width || (height ? height * naturalAspect : 200);
    const displayHeight = height || displayWidth / naturalAspect;
    image.setDisplaySize(displayWidth, displayHeight);

    const glow = scene.add.image(0, 0, textureKey)
      .setDisplaySize(displayWidth * 1.06, displayHeight * 1.06)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    visualContainer.add([glow, image]);

    // Hit area stays at scale 1 so hover/press scaling never shifts the clickable area
    const hitArea = scene.add.rectangle(0, 0, displayWidth, displayHeight, 0x000000, 0);
    container.add([visualContainer, hitArea]);

    let isDisabled = disabled;
    let isHovered = false;
    let isPressed = false;

    const syncVisual = () => {
      if (isDisabled) {
        visualContainer.setScale(1);
        visualContainer.y = 0;
        visualContainer.alpha = disabledAlpha;
        glow.setAlpha(0);
        if (disabledTint !== null) image.setTint(disabledTint);
      } else if (isPressed) {
        visualContainer.setScale(pressScale);
        visualContainer.y = 2;
        visualContainer.alpha = 0.92;
        glow.setAlpha(0.3);
        image.clearTint();
      } else if (isHovered) {
        visualContainer.setScale(hoverScale);
        visualContainer.y = 0;
        visualContainer.alpha = 1;
        glow.setAlpha(0.5);
        image.clearTint();
      } else {
        visualContainer.setScale(1);
        visualContainer.y = 0;
        visualContainer.alpha = 1;
        glow.setAlpha(0);
        image.clearTint();
      }
    };

    const applyCursor = () => {
      if (hitArea.input) {
        hitArea.input.cursor = isDisabled ? 'not-allowed' : 'pointer';
      }
    };

    const resetState = () => {
      isHovered = false;
      isPressed = false;
      syncVisual();
    };

    hitArea.setInteractive({ useHandCursor: !isDisabled });
    applyCursor();
    syncVisual();

    hitArea.on('pointerover', () => {
      if (isDisabled) return;
      isHovered = true;
      syncVisual();
    });

    hitArea.on('pointerout', () => {
      resetState();
    });

    hitArea.on('pointerdown', () => {
      if (scene._isTransitioning || isDisabled) return;
      isPressed = true;
      syncVisual();
      if (onPointerDown) onPointerDown(container);
    });

    hitArea.on('pointerup', (pointer) => {
      if (scene._isTransitioning || isDisabled || !isPressed) {
        resetState();
        return;
      }
      isPressed = false;
      if (pointer && pointer.wasTouch) isHovered = false;
      syncVisual();
      callback();
    });

    hitArea.on('pointerupoutside', () => {
      resetState();
    });

    const onGameOut = () => resetState();
    scene.input.on('gameout', onGameOut);
    container.once('destroy', () => {
      scene.input.off('gameout', onGameOut);
    });

    container.setButtonDisabled = (nextDisabled) => {
      isDisabled = nextDisabled;
      isHovered = false;
      isPressed = false;
      applyCursor();
      syncVisual();
    };

    container.visualContainer = visualContainer;
    container.buttonImage = image;
    return container;
  }

  static createBackButton(scene, callback) {
    return this.createImageButton(scene, 78, 34, 'btn_back', callback, {
      width: 104,
      depth: 20
    });
  }

  static createPauseButton(scene, x, y, callback, options = {}) {
    return this.createImageButton(scene, x, y, 'btn_pause', callback, {
      width: 44,
      depth: options.depth ?? 8,
      hoverScale: 1.08,
      pressScale: 0.94
    });
  }

  // Botão de som ilustrado: som ligado (azul, com ondas) / desligado (cinzento com X vermelho).
  // O estado visual segue sempre o SoundManager real (soundManager.muted), que persiste
  // o mute no localStorage e retoma o contexto de áudio. Tamanho fixo nos dois estados.
  static createSoundToggle(scene, x, y, depth = 20) {
    const soundManager = scene.registry.get('soundManager');
    const size = 36;
    const container = scene.add.container(x, y).setDepth(depth);
    const visual = scene.add.container(0, 0);
    // Silhueta escura atrás do botão (sombra de recorte, sem caixa retangular)
    const shadow = scene.add.image(1.5, 2.5, 'ui_sound_on').setDisplaySize(size, size).setTint(0x000000).setAlpha(0.35);
    const icon = scene.add.image(0, 0, 'ui_sound_on').setDisplaySize(size, size);
    visual.add([shadow, icon]);

    const hitArea = scene.add.rectangle(0, 0, size + 2, size + 2, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    container.add([visual, hitArea]);

    let isHovered = false;
    let isPressed = false;

    const syncTexture = () => {
      const key = soundManager && soundManager.muted ? 'ui_sound_off' : 'ui_sound_on';
      icon.setTexture(key).setDisplaySize(size, size);
      shadow.setTexture(key).setDisplaySize(size, size);
    };

    const syncVisual = () => {
      visual.setScale(isPressed ? 0.95 : isHovered ? 1.04 : 1);
      visual.y = isPressed ? 1 : 0;
    };

    const resetState = () => {
      isHovered = false;
      isPressed = false;
      syncVisual();
    };

    syncTexture();
    syncVisual();

    hitArea.on('pointerover', () => {
      isHovered = true;
      syncVisual();
    });

    hitArea.on('pointerout', () => {
      resetState();
    });

    hitArea.on('pointerdown', () => {
      if (scene._isTransitioning) return;
      isPressed = true;
      syncVisual();
    });

    hitArea.on('pointerup', (pointer) => {
      if (scene._isTransitioning || !isPressed) {
        resetState();
        return;
      }
      isPressed = false;
      if (pointer && pointer.wasTouch) isHovered = false;
      if (soundManager) soundManager.setMuted(!soundManager.muted);
      syncTexture();
      syncVisual();
    });

    hitArea.on('pointerupoutside', () => {
      resetState();
    });

    const onGameOut = () => resetState();
    scene.input.on('gameout', onGameOut);
    container.once('destroy', () => {
      scene.input.off('gameout', onGameOut);
    });

    container.syncSoundState = syncTexture;
    container.buttonImage = icon;
    return container;
  }

  static bindBackKey(scene, callback) {
    const onKeyDown = (event) => {
      if (scene._isTransitioning || !scene.scene.isActive()) return;
      if (event.code === 'Escape' || event.code === 'Backspace') {
        event.preventDefault();
        callback();
      }
    };

    scene.input.keyboard.on('keydown', onKeyDown);
    scene.events.once('shutdown', () => {
      scene.input.keyboard.off('keydown', onKeyDown);
    });
  }
}
