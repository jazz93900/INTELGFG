import Phaser from "phaser";

/**
 * Generates crisp, luminous procedural textures for SIGNVERSE's fantasy world
 * so zero external image files can fail or break.
 */
export function ensureSignverseTextures(scene: Phaser.Scene) {
  if (scene.textures.exists("mage")) return;

  // 1. Player Mage Sprite (hooded astral spellcaster with glowing staff)
  const mage = scene.add.graphics();
  mage.fillStyle(0x312e81, 1);
  mage.fillRoundedRect(18, 22, 28, 34, 10);
  mage.fillStyle(0x6d28d9, 1);
  mage.fillTriangle(32, 4, 14, 30, 50, 30); // Wizard hood/hat
  mage.fillStyle(0xfde68a, 0.9);
  mage.fillCircle(32, 22, 6); // Face glow
  mage.fillStyle(0x22d3ee, 1);
  mage.fillCircle(29, 21, 1.8);
  mage.fillCircle(35, 21, 1.8);
  // Arcane Staff
  mage.lineStyle(3, 0xf59e0b, 1);
  mage.lineBetween(50, 12, 50, 56);
  mage.fillStyle(0x22d3ee, 1);
  mage.fillCircle(50, 10, 5);
  mage.fillStyle(0xffffff, 0.9);
  mage.fillCircle(50, 10, 2);
  mage.generateTexture("mage", 64, 64);
  mage.destroy();

  // 2. Soft Glow Particle
  const glow = scene.add.graphics();
  glow.fillStyle(0xffffff, 0.25);
  glow.fillCircle(16, 16, 15);
  glow.fillStyle(0xffffff, 0.6);
  glow.fillCircle(16, 16, 9);
  glow.fillStyle(0xffffff, 1);
  glow.fillCircle(16, 16, 4);
  glow.generateTexture("particle_glow", 32, 32);
  glow.destroy();

  // 3. Ember Bolt Projectile
  const bolt = scene.add.graphics();
  bolt.fillStyle(0xf59e0b, 0.4);
  bolt.fillCircle(16, 16, 14);
  bolt.fillStyle(0xfbbf24, 0.9);
  bolt.fillCircle(16, 16, 9);
  bolt.fillStyle(0xffffff, 1);
  bolt.fillCircle(16, 16, 4);
  bolt.generateTexture("ember_bolt", 32, 32);
  bolt.destroy();

  // 4. Shadow Orb / Enemy Projectile
  const shadowOrb = scene.add.graphics();
  shadowOrb.fillStyle(0xdc2626, 0.35);
  shadowOrb.fillCircle(16, 16, 15);
  shadowOrb.fillStyle(0x9333ea, 0.9);
  shadowOrb.fillCircle(16, 16, 9);
  shadowOrb.fillStyle(0xfca5a5, 1);
  shadowOrb.fillCircle(16, 16, 4);
  shadowOrb.generateTexture("shadow_orb", 32, 32);
  shadowOrb.destroy();

  // 5. Energy Crystal
  const crystal = scene.add.graphics();
  crystal.fillStyle(0x22d3ee, 0.3);
  crystal.fillCircle(20, 20, 18);
  crystal.fillStyle(0x06b6d4, 1);
  crystal.fillPoints(
    [
      new Phaser.Geom.Point(20, 4),
      new Phaser.Geom.Point(32, 20),
      new Phaser.Geom.Point(20, 36),
      new Phaser.Geom.Point(8, 20),
    ],
    true
  );
  crystal.fillStyle(0xa5f3fc, 0.9);
  crystal.fillPoints(
    [
      new Phaser.Geom.Point(20, 8),
      new Phaser.Geom.Point(26, 20),
      new Phaser.Geom.Point(20, 28),
      new Phaser.Geom.Point(14, 20),
    ],
    true
  );
  crystal.generateTexture("crystal", 40, 40);
  crystal.destroy();

  // 6. Shadow Sentinel Enemy
  const enemy = scene.add.graphics();
  enemy.fillStyle(0x4c1d95, 0.95);
  enemy.fillCircle(32, 28, 22);
  enemy.fillTriangle(12, 30, 52, 30, 32, 60);
  enemy.lineStyle(2, 0xc084fc, 0.9);
  enemy.strokeCircle(32, 28, 22);
  enemy.fillStyle(0xf43f5e, 1);
  enemy.fillCircle(24, 26, 4);
  enemy.fillCircle(40, 26, 4);
  enemy.generateTexture("shadow_wraith", 64, 64);
  enemy.destroy();

  // 7. Ancient Portal Ring
  const portal = scene.add.graphics();
  portal.lineStyle(5, 0x22d3ee, 0.85);
  portal.strokeCircle(48, 48, 40);
  portal.lineStyle(3, 0xa855f7, 0.9);
  portal.strokeCircle(48, 48, 30);
  portal.fillStyle(0x38bdf8, 0.25);
  portal.fillCircle(48, 48, 28);
  portal.generateTexture("portal_ring", 96, 96);
  portal.destroy();

  // 8. Resonance Rune Pillar / Switch
  const rune = scene.add.graphics();
  rune.fillStyle(0x1e1b4b, 1);
  rune.fillRoundedRect(8, 8, 40, 40, 10);
  rune.lineStyle(3, 0xa855f7, 1);
  rune.strokeRoundedRect(8, 8, 40, 40, 10);
  rune.lineStyle(2, 0x22d3ee, 0.9);
  rune.strokeCircle(28, 28, 11);
  rune.generateTexture("rune_node", 56, 56);
  rune.destroy();
}
