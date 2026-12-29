import Phaser from 'phaser';

// Fonte bitmap 3D (atlas + metadados gerados a partir do sheet de 44 glifos).
// - drawBitmapText(): renderizador proporcional para Phaser (canvas/WebGL)
// - createDomBitmapText(): componente reutilizável para etiquetas HUD em DOM
// Todos os caracteres são mapeados para maiúsculas; caracteres sem glifo e
// textos longos (corpo/tooltips) caem no fallback sans-serif arredondado com
// contorno #231815.
export const BITMAP_FONT_TEXTURE = 'font_atlas';
export const BITMAP_FONT_DATA = 'font_atlas_data';
export const BITMAP_FONT_ATLAS_URL = 'assets/ui/font_atlas.png';

const OUTLINE_COLOR = '#231815';
const DEFAULT_FILL = '#fff3cf';
const FALLBACK_FAMILY = '"Baloo 2", "Fredoka", "Arial Rounded MT Bold", "Nunito", "Segoe UI", system-ui, sans-serif';
const NARROW_CHARS = new Set(['I', '1', '!', '.', ',', ':']);

function parseTint(color) {
  if (color == null) return null;
  if (typeof color === 'number') return color;
  const hex = String(color).replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
  return parseInt(hex, 16);
}

function getFont(scene) {
  const meta = scene.cache.json.get(BITMAP_FONT_DATA);
  const texture = scene.textures.get(BITMAP_FONT_TEXTURE);
  if (!meta || !texture) return null;
  if (!texture.__bitmapFontFrames) {
    Object.entries(meta.glyphs).forEach(([ch, g]) => {
      if (!texture.has(ch)) texture.add(ch, 0, g.x, g.y, g.w, g.h);
    });
    texture.__bitmapFontFrames = true;
  }
  return meta;
}

function spacingAfter(meta, a, b, scale) {
  let spacing = meta.letterSpacing * scale;
  if (NARROW_CHARS.has(a)) spacing *= 0.45;
  if (NARROW_CHARS.has(b)) spacing *= 0.7;
  return spacing;
}

export class BitmapText extends Phaser.GameObjects.Container {
  constructor(scene, x, y, text, options = {}) {
    super(scene, x, y);
    this.type = 'BitmapText';
    this.meta = getFont(scene);
    this._options = {
      fontSize: 24,
      originX: 0,
      originY: 0.5,
      align: 'left',
      color: null,
      depth: 0,
      maxGlyphs: 26,
      forceFallback: false,
      ...options
    };
    this._originX = this._options.originX;
    this._originY = this._options.originY;
    this._color = this._options.color;
    this._text = '';
    this._glyphs = [];
    this._fallbackChars = [];
    this._fallbackText = null;
    this.setDepth(this._options.depth);
    scene.add.existing(this);
    this.setText(text);
  }

  setOrigin(originX, originY = originX) {
    this._originX = originX;
    this._originY = originY;
    return this.setText(this._text);
  }

  setText(value) {
    const raw = value == null ? '' : String(value);
    this._text = raw;
    this.removeAll(true);
    this._glyphs = [];
    this._fallbackChars = [];
    this._fallbackText = null;

    const meta = this.meta;
    if (!meta) {
      this.buildFallback(raw);
      return this;
    }
    const opts = this._options;
    const upper = raw.toUpperCase();
    const flatLength = upper.replace(/\n/g, '').length;
    if (opts.forceFallback || flatLength > opts.maxGlyphs) {
      this.buildFallback(raw);
      return this;
    }

    const scale = opts.fontSize / meta.capHeight;
    const tint = parseTint(this._color);
    const lines = upper.split('\n');
    const lineHeight = meta.lineHeight * scale;
    const ascent = meta.capHeight * scale;
    const descent = meta.descent * scale;
    const blockHeight = (lines.length - 1) * lineHeight + ascent + descent;
    const top = -this._originY * blockHeight;

    // 1) Measure each line
    const measurer = this.scene.make.text({
      add: false,
      text: '',
      style: {
        fontFamily: FALLBACK_FAMILY,
        fontSize: `${Math.max(8, Math.round(opts.fontSize * 1.08))}px`,
        fontStyle: 'bold'
      }
    });
    const layout = lines.map((line) => {
      const items = [];
      let cursor = 0;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === ' ') {
          cursor += meta.spaceWidth * scale;
          continue;
        }
        const glyph = meta.glyphs[ch];
        if (glyph) {
          items.push({ type: 'glyph', ch, glyph, x: cursor });
          cursor += glyph.w * scale;
        } else {
          measurer.setText(ch);
          const width = measurer.width;
          items.push({ type: 'fallback', ch, x: cursor, w: width });
          cursor += width;
        }
        const next = i + 1 < line.length ? line[i + 1] : '';
        if (next && next !== ' ') {
          cursor += spacingAfter(meta, ch, next, scale) * (glyph ? 1 : 0.5);
        } else if (next === ' ') {
          cursor += meta.letterSpacing * scale * 0.5;
        }
      }
      return { items, width: cursor };
    });
    measurer.destroy();

    const blockWidth = layout.reduce((max, line) => Math.max(max, line.width), 0);

    // 2) Place items
    layout.forEach((line, lineIndex) => {
      const lineTop = top + lineIndex * lineHeight;
      const baselineY = lineTop + ascent;
      let lineStart = -this._originX * blockWidth;
      if (opts.align === 'center') lineStart += (blockWidth - line.width) / 2;
      else if (opts.align === 'right') lineStart += blockWidth - line.width;

      line.items.forEach((item) => {
        if (item.type === 'glyph') {
          const g = item.glyph;
          const img = this.scene.make.image({
            x: lineStart + item.x,
            y: baselineY - g.baselineOffset * scale,
            key: BITMAP_FONT_TEXTURE,
            frame: item.ch,
            add: false
          });
          img.setOrigin(0, 0);
          img.setScale(scale);
          if (tint !== null) img.setTint(tint);
          this.add(img);
          this._glyphs.push(img);
        } else {
          const textObj = this.scene.make.text({
            x: lineStart + item.x,
            y: baselineY - ascent,
            text: item.ch,
            add: false,
            style: {
              fontFamily: FALLBACK_FAMILY,
              fontSize: `${Math.max(8, Math.round(opts.fontSize * 1.08))}px`,
              fontStyle: 'bold',
              color: this._color || DEFAULT_FILL,
              stroke: OUTLINE_COLOR,
              strokeThickness: Math.max(2, Math.round(opts.fontSize * 0.16)),
              padding: { x: 1, y: 1 }
            }
          });
          textObj.setOrigin(0, 0);
          this.add(textObj);
          this._fallbackChars.push(textObj);
        }
      });
    });

    this.width = Math.ceil(blockWidth);
    this.height = Math.ceil(blockHeight);
    return this;
  }

  buildFallback(rawText) {
    const opts = this._options;
    const px = Math.max(8, Math.round(opts.fontSize * 1.12));
    const textObj = this.scene.make.text({
      x: 0,
      y: 0,
      text: rawText,
      add: false,
      style: {
        fontFamily: FALLBACK_FAMILY,
        fontSize: `${px}px`,
        fontStyle: 'bold',
        color: this._color || DEFAULT_FILL,
        stroke: OUTLINE_COLOR,
        strokeThickness: Math.max(2, Math.round(px * 0.16)),
        align: opts.align,
        padding: { x: 4, y: 2 },
        resolution: Math.min(2, window.devicePixelRatio || 1)
      }
    });
    textObj.setOrigin(this._originX, this._originY);
    this.add(textObj);
    this._fallbackText = textObj;
    this.width = textObj.width;
    this.height = textObj.height;
    return this;
  }

  setColor(color) {
    this._color = color;
    const tint = parseTint(color);
    this._glyphs.forEach((img) => {
      if (tint === null) img.clearTint();
      else img.setTint(tint);
    });
    const fill = color || DEFAULT_FILL;
    this._fallbackChars.forEach((textObj) => textObj.setColor(fill));
    if (this._fallbackText) this._fallbackText.setColor(fill);
    return this;
  }

  getText() {
    return this._text;
  }
}

// Renderizador de texto bitmap proporcional para Phaser.
// options: fontSize (altura das maiúsculas em px lógicos), originX/originY (0..1),
// align ('left'|'center'|'right'), color ('#rrggbb' ou 0xRRGGBB), depth,
// maxGlyphs (acima deste tamanho usa fallback), forceFallback (bool).
export function drawBitmapText(scene, x, y, text, options = {}) {
  return new BitmapText(scene, x, y, text, options);
}

// Componente DOM reutilizável (etiquetas HUD / cabeçalhos fora do canvas).
// Devolve { element, setText(text), destroy() }. Usa o mesmo atlas e metadados;
// o fallback sans-serif com contorno #231815 é usado para texto longo.
export async function createDomBitmapText(parent, text, options = {}) {
  const meta = options.meta || await fetch(options.metaUrl || 'assets/ui/font_atlas.json').then((r) => r.json());
  const atlasUrl = options.atlasUrl || BITMAP_FONT_ATLAS_URL;
  const el = document.createElement('div');
  el.className = 'bmf-text';
  el.style.cssText = 'position:relative;display:inline-block;image-rendering:auto;line-height:1;user-select:none;vertical-align:middle;';

  const api = {
    element: el,
    setText(next) { render(next); },
    destroy() { el.remove(); }
  };

  function render(next) {
    const raw = next == null ? '' : String(next);
    const fontSize = options.fontSize || 24;
    const color = options.color || null;
    const upper = raw.toUpperCase();
    const s = fontSize / meta.capHeight;
    const narrow = new Set(meta.narrowChars || []);
    el.innerHTML = '';
    el.style.height = `${Math.round(((meta.capHeight + meta.descent) / meta.capHeight) * fontSize)}px`;
    el.style.whiteSpace = '';

    if (options.maxGlyphs && upper.length > options.maxGlyphs) {
      // Texto longo: bloco de fallback sans-serif em fluxo normal (largura automática)
      const span = document.createElement('span');
      span.textContent = raw;
      span.style.cssText = `display:inline-block;white-space:nowrap;font:700 ${Math.round(fontSize * 1.12)}px ${FALLBACK_FAMILY};color:${color || DEFAULT_FILL};-webkit-text-stroke:${Math.max(2, Math.round(fontSize * 0.16))}px ${OUTLINE_COLOR};paint-order:stroke fill;`;
      el.appendChild(span);
      el.style.width = 'auto';
      return;
    }

    let cursor = 0;
    const nodes = [];
    for (let i = 0; i < upper.length; i += 1) {
      const ch = upper[i];
      if (ch === ' ') {
        cursor += meta.spaceWidth * s;
        continue;
      }
      const g = meta.glyphs[ch];
      if (!g) {
        const span = document.createElement('span');
        span.textContent = ch;
        span.style.cssText = `position:absolute;left:${cursor}px;top:0;font:700 ${Math.round(fontSize * 1.08)}px ${FALLBACK_FAMILY};color:${color || DEFAULT_FILL};-webkit-text-stroke:${Math.max(1.5, Math.round(fontSize * 0.16))}px ${OUTLINE_COLOR};paint-order:stroke fill;`;
        nodes.push(span);
        cursor += fontSize * 0.62 + meta.letterSpacing * s * 0.5;
        continue;
      }
      const span = document.createElement('span');
      span.style.cssText = `position:absolute;left:${cursor}px;top:${(meta.capHeight - g.baselineOffset) * s}px;width:${g.w * s}px;height:${g.h * s}px;background-image:url(${atlasUrl});background-repeat:no-repeat;background-size:${meta.width * s}px ${meta.height * s}px;background-position:${-g.x * s}px ${-g.y * s}px;image-rendering:auto;`;
      nodes.push(span);
      let spacing = meta.letterSpacing * s;
      if (narrow.has(ch)) spacing *= 0.45;
      if (i + 1 < upper.length && narrow.has(upper[i + 1])) spacing *= 0.7;
      cursor += g.w * s + spacing;
    }
    el.style.width = `${Math.ceil(cursor)}px`;
    nodes.forEach((node) => el.appendChild(node));
  }

  render(text);
  if (parent) parent.appendChild(el);
  return api;
}
