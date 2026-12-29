// Escala de renderização: mantém as coordenadas lógicas 800x600 e aumenta a
// resolução real do canvas (e o zoom da câmara) para ficar nítido em ecrãs
// de alta densidade e em janelas maiores.
const BASE_WIDTH = 800;
const BASE_HEIGHT = 600;
const MAX_RENDER_SCALE = 3;

let renderScale = 1;
let dprQuery = null;
let dprHandler = null;

export function getRenderScale() {
  return renderScale;
}

function computeRenderScale() {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const viewportWidth = window.innerWidth || BASE_WIDTH;
  const viewportHeight = window.innerHeight || BASE_HEIGHT;
  const fitScale = Math.min(viewportWidth / BASE_WIDTH, viewportHeight / BASE_HEIGHT);
  const needed = fitScale * dpr;
  if (needed <= 1) return 1;
  return Math.min(MAX_RENDER_SCALE, Math.ceil(needed));
}

function refreshTextResolution(items) {
  if (!items) return;
  for (let i = 0; i < items.length; i += 1) {
    const child = items[i];
    if (!child) continue;
    if (child.type === 'Text' && typeof child.setResolution === 'function') {
      if (child.style.resolution !== renderScale) {
        child.setResolution(renderScale);
      }
    } else if (Array.isArray(child.list)) {
      refreshTextResolution(child.list);
    }
  }
}

export function applyToScene(scene) {
  const camera = scene && scene.cameras ? scene.cameras.main : null;
  if (!camera) return;
  if (camera.zoomX !== renderScale || camera.zoomY !== renderScale) {
    camera.setZoom(renderScale);
  }
  camera.centerOn(BASE_WIDTH / 2, BASE_HEIGHT / 2);
  if (scene.children && scene.children.list) {
    refreshTextResolution(scene.children.list);
  }
}

function update(game) {
  const next = computeRenderScale();
  if (next !== renderScale) {
    renderScale = next;
    // Atualiza primeiro as dimensões do contentor para o FIT usar o tamanho correto
    game.scale.getParentBounds();
    game.scale.resize(BASE_WIDTH * next, BASE_HEIGHT * next);
  }
  game.scene.getScenes(true).forEach((scene) => applyToScene(scene));
}

function watchDpr(game) {
  if (!window.matchMedia) return;
  if (dprQuery && dprHandler) {
    if (dprQuery.removeEventListener) dprQuery.removeEventListener('change', dprHandler);
    else if (dprQuery.removeListener) dprQuery.removeListener(dprHandler);
  }
  const dpr = window.devicePixelRatio || 1;
  dprQuery = window.matchMedia(`(resolution: ${dpr}dppx)`);
  dprHandler = () => {
    update(game);
    watchDpr(game);
  };
  if (dprQuery.addEventListener) dprQuery.addEventListener('change', dprHandler);
  else if (dprQuery.addListener) dprQuery.addListener(dprHandler);
}

export function initDisplayScale(game) {
  const onResize = () => {
    update(game);
    watchDpr(game);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  watchDpr(game);
  if (game.isBooted) {
    update(game);
  } else {
    game.events.once('ready', () => update(game));
  }
}
