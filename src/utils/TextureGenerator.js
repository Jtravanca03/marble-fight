// Texturas geradas em código são desenhadas com superamostragem (3x) para
// continuarem nítidas em ecrãs de alta densidade. O tamanho lógico no jogo
// não muda: os sprites usam setDisplaySize para o tamanho original.
const TEX_SCALE = 3;
const PICKUP_SIZE = 40;
const RING_SIZE = 84;
const PARTICLE_SIZE = 8;

export class TextureGenerator {
  static generateAll(scene) {
    this.generateShieldPickup(scene);
    this.generateHeartPickup(scene);
    this.generateAk47Pickup(scene);
    this.generateSniperPickup(scene);
    this.generateRpgPickup(scene);
    this.generateGrenadePickup(scene);
    this.generateShieldRing(scene);
    this.generateParticle(scene);
  }

  static generateShieldPickup(scene) {
    const shieldImage = scene.textures.get('shield_blue').getSourceImage();
    const size = PICKUP_SIZE * TEX_SCALE;
    const canvasTexture = scene.textures.createCanvas('pickup_shield', size, size);
    const ctx = canvasTexture.context;
    ctx.clearRect(0, 0, size, size);

    const scale = Math.min((38 * TEX_SCALE) / shieldImage.width, (38 * TEX_SCALE) / shieldImage.height);
    const width = shieldImage.width * scale;
    const height = shieldImage.height * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(shieldImage, (size - width) / 2, (size - height) / 2, width, height);

    canvasTexture.refresh();
  }

  static generateHeartPickup(scene) {
    const heartImage = scene.textures.get('heart').getSourceImage();
    const size = PICKUP_SIZE * TEX_SCALE;
    const canvasTexture = scene.textures.createCanvas('pickup_heart', size, size);
    const ctx = canvasTexture.context;
    ctx.clearRect(0, 0, size, size);

    const scale = Math.min((38 * TEX_SCALE) / heartImage.width, (36 * TEX_SCALE) / heartImage.height);
    const width = heartImage.width * scale;
    const height = heartImage.height * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(heartImage, (size - width) / 2, (size - height) / 2, width, height);

    canvasTexture.refresh();
  }

  static generateAk47Pickup(scene) {
    const weaponImage = scene.textures.get('weapon_ak47').getSourceImage();
    const size = PICKUP_SIZE * TEX_SCALE;
    const half = size / 2;
    const canvasTexture = scene.textures.createCanvas('pickup_ak47', size, size);
    const ctx = canvasTexture.context;
    ctx.clearRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(half, half, 19 * TEX_SCALE, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();
    ctx.lineWidth = 2 * TEX_SCALE;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-0.35);
    ctx.drawImage(weaponImage, -15 * TEX_SCALE, -7.5 * TEX_SCALE, 30 * TEX_SCALE, 15 * TEX_SCALE);
    ctx.restore();

    canvasTexture.refresh();
  }

  static generateSniperPickup(scene) {
    const weaponImage = scene.textures.get('weapon_sniper').getSourceImage();
    const size = PICKUP_SIZE * TEX_SCALE;
    const half = size / 2;
    const canvasTexture = scene.textures.createCanvas('pickup_sniper', size, size);
    const ctx = canvasTexture.context;
    ctx.clearRect(0, 0, size, size);

    // Círculo roxo com anel branco (distinto dos restantes pickups)
    ctx.beginPath();
    ctx.arc(half, half, 19 * TEX_SCALE, 0, Math.PI * 2);
    ctx.fillStyle = '#7c3aed';
    ctx.fill();
    ctx.lineWidth = 2 * TEX_SCALE;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    // Ícone do rifle (asset já na horizontal, cano para a direita)
    const drawWidth = 30 * TEX_SCALE;
    const drawHeight = drawWidth * (weaponImage.height / weaponImage.width);
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-0.3);
    ctx.drawImage(weaponImage, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    ctx.restore();

    canvasTexture.refresh();
  }

  static generateRpgPickup(scene) {
    const weaponImage = scene.textures.get('weapon_rpg').getSourceImage();
    const size = PICKUP_SIZE * TEX_SCALE;
    const half = size / 2;
    const canvasTexture = scene.textures.createCanvas('pickup_rpg', size, size);
    const ctx = canvasTexture.context;
    ctx.clearRect(0, 0, size, size);

    // Círculo vermelho com anel branco (distinto dos restantes pickups)
    ctx.beginPath();
    ctx.arc(half, half, 19 * TEX_SCALE, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.lineWidth = 2 * TEX_SCALE;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    // Ícone do lançador (asset já na horizontal, boca para a direita)
    const drawWidth = 30 * TEX_SCALE;
    const drawHeight = drawWidth * (weaponImage.height / weaponImage.width);
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-0.3);
    ctx.drawImage(weaponImage, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    ctx.restore();

    canvasTexture.refresh();
  }

  static generateGrenadePickup(scene) {
    const grenadeImage = scene.textures.get('grenade').getSourceImage();
    const size = PICKUP_SIZE * TEX_SCALE;
    const half = size / 2;
    const canvasTexture = scene.textures.createCanvas('pickup_grenade', size, size);
    const ctx = canvasTexture.context;
    ctx.clearRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(half, half, 19 * TEX_SCALE, 0, Math.PI * 2);
    ctx.fillStyle = '#65a30d';
    ctx.fill();
    ctx.lineWidth = 2 * TEX_SCALE;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-0.25);
    ctx.drawImage(grenadeImage, -12 * TEX_SCALE, -12 * TEX_SCALE, 24 * TEX_SCALE, 24 * TEX_SCALE);
    ctx.restore();

    canvasTexture.refresh();
  }

  static generateShieldRing(scene) {
    const shieldImage = scene.textures.get('shield_blue').getSourceImage();
    const size = RING_SIZE * TEX_SCALE;
    const canvasTexture = scene.textures.createCanvas('ring_shield', size, size);
    const ctx = canvasTexture.context;
    ctx.clearRect(0, 0, size, size);

    // Anel azul à volta do marble (raio 38, 4px) com brilho suave
    ctx.save();
    ctx.beginPath();
    ctx.arc(42 * TEX_SCALE, 42 * TEX_SCALE, 38 * TEX_SCALE, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.9)';
    ctx.lineWidth = 4 * TEX_SCALE;
    ctx.shadowColor = 'rgba(96, 165, 250, 0.9)';
    ctx.shadowBlur = 6 * TEX_SCALE;
    ctx.stroke();
    ctx.restore();

    // Selo com o ícone do escudo azul no canto superior direito do anel
    const badgeX = 66 * TEX_SCALE;
    const badgeY = 18 * TEX_SCALE;
    const badgeR = 16 * TEX_SCALE;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 2 * TEX_SCALE;
    ctx.strokeStyle = '#60a5fa';
    ctx.stroke();

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(shieldImage, badgeX - 13 * TEX_SCALE, badgeY - 13 * TEX_SCALE, 26 * TEX_SCALE, 26 * TEX_SCALE);

    canvasTexture.refresh();
  }

  static generateParticle(scene) {
    const graphics = scene.make.graphics({ x: 0, y: 0, add: false });
    const size = 3 * TEX_SCALE;
    graphics.fillStyle(0xffffff).fillCircle(size / 2, size / 2, size / 2);
    graphics.generateTexture('particle', size, size);
    graphics.destroy();
  }
}
