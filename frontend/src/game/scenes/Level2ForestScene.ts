import Phaser from "phaser";
import { ensureSignverseTextures } from "../visuals/ProceduralTextures";
import { BaseLevelScene } from "./BaseLevelScene";

export class Level2ForestScene extends BaseLevelScene {
  protected readonly levelNumber = 2;
  protected readonly levelTitle = "The Enchanted Forest";

  private crystals!: Phaser.Physics.Arcade.Group;
  private wisps!: Phaser.Physics.Arcade.Group;
  private switches: Array<{ sprite: Phaser.Physics.Arcade.Sprite; gate: Phaser.GameObjects.Rectangle; active: boolean }> = [];
  private gateColliders: Phaser.Physics.Arcade.Collider[] = [];
  private portalSprite!: Phaser.GameObjects.Sprite;

  private crystalsCollected = 0;
  private switchesActivated = 0;
  private portalReady = false;

  constructor() {
    super({ key: "Level2ForestScene" });
  }

  public create() {
    ensureSignverseTextures(this);
    this.initBaseWorld(0x061522);

    // Mystical forest backdrop trees & glowing pools
    for (let i = 0; i < 10; i++) {
      const tx = 85 + i * 95;
      const ty = i % 2 === 0 ? 75 : 475;
      this.add.circle(tx, ty, 38, 0x064e3b, 0.55).setStrokeStyle(2, 0x34d399, 0.35);
    }

    this.createPlayer(90, 270);

    this.crystals = this.physics.add.group();
    this.wisps = this.physics.add.group();
    this.switches = [];
    this.gateColliders = [];

    // Two Rune Gates dividing the forest path
    const gate1 = this.add.rectangle(360, 270, 24, 420, 0x7c3aed, 0.55);
    gate1.setStrokeStyle(2, 0x22d3ee, 0.9);
    this.physics.add.existing(gate1, true);

    const gate2 = this.add.rectangle(660, 270, 24, 420, 0x059669, 0.55);
    gate2.setStrokeStyle(2, 0x34d399, 0.9);
    this.physics.add.existing(gate2, true);

    this.gateColliders.push(this.physics.add.collider(this.player, gate1));
    this.gateColliders.push(this.physics.add.collider(this.player, gate2));

    // Switch 1 (hit with Ember Bolt) & Switch 2 (hit with Astral Pulse or Bolt)
    const sw1 = this.physics.add.sprite(260, 145, "rune_node").setImmovable(true);
    const sw2 = this.physics.add.sprite(560, 405, "rune_node").setImmovable(true);
    this.switches.push({ sprite: sw1, gate: gate1, active: false });
    this.switches.push({ sprite: sw2, gate: gate2, active: false });

    // 4 Collectible Energy Crystals
    const crystalCoords = [
      { x: 210, y: 390 },
      { x: 460, y: 150 },
      { x: 520, y: 270 },
      { x: 760, y: 165 },
    ];
    for (const c of crystalCoords) {
      const sp = this.crystals.create(c.x, c.y, "crystal") as Phaser.Physics.Arcade.Sprite;
      this.tweens.add({ targets: sp, scale: 1.15, duration: 900, yoyo: true, repeat: -1 });
    }

    // 2 Moving Wisp Obstacles
    const w1 = this.wisps.create(470, 120, "shadow_wraith") as Phaser.Physics.Arcade.Sprite;
    w1.setScale(0.75);
    w1.setVelocityY(this.accessibility?.extendedTiming ? 105 : 145);
    w1.setBounce(1).setCollideWorldBounds(true);

    const w2 = this.wisps.create(740, 420, "shadow_wraith") as Phaser.Physics.Arcade.Sprite;
    w2.setScale(0.75);
    w2.setVelocityY(this.accessibility?.extendedTiming ? -110 : -155);
    w2.setBounce(1).setCollideWorldBounds(true);

    this.portalSprite = this.add.sprite(865, 270, "portal_ring").setAlpha(0.25);

    this.add
      .text(480, 32, "Move (WASD/Arrows) • Hit Rune Switches to unseal Gates • Shield past Wisps • Gather Crystals", {
        fontFamily: "Inter, sans-serif",
        fontSize: "15px",
        color: "#D1FAE5",
        backgroundColor: "#06202A",
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.objectives = [
      { id: "switches", label: "Unlock 2 Forest Rune Gates (0/2)", completed: false },
      { id: "crystals", label: "Collect 4 Energy Crystals (0/4)", completed: false },
      { id: "portal", label: "Open the Forest Portal at the East Grove", completed: false },
    ];

    this.crystalsCollected = 0;
    this.switchesActivated = 0;
    this.portalReady = false;

    this.physics.add.overlap(this.player, this.crystals, (_p, cObj) => {
      const cr = cObj as Phaser.Physics.Arcade.Sprite;
      this.spawnRingBurst(cr.x, cr.y, 0x34d399, 44);
      cr.destroy();
      this.crystalsCollected += 1;
      this.energy = Math.min(this.maxEnergy, this.energy + 20);
      this.addScore(140);
      this.objectives[1].label = `Collect 4 Energy Crystals (${this.crystalsCollected}/4)`;
      this.emitCaption("sound", `[CRYSTAL COLLECTED] (${this.crystalsCollected}/4)`, "center");
      if (this.crystalsCollected >= 4) {
        this.completeObjective("crystals");
        this.checkPortalUnlock();
      }
      this.emitHud();
    });

    let lastWispHit = 0;
    this.physics.add.overlap(this.player, this.wisps, () => {
      if (this.time.now - lastWispHit < 900) return;
      lastWispHit = this.time.now;
      this.damagePlayer(15, "Forest Wisp");
    });

    this.emitCaption("dialogue", "Ancient Grove: Fire Ember Bolts at the Rune Switches to unseal the gates.", "left");
    this.emitHud();
  }

  private activateSwitch(idx: number) {
    const sw = this.switches[idx];
    if (!sw || sw.active) return;
    sw.active = true;
    sw.sprite.setTint(0x34d399);
    this.spawnRingBurst(sw.sprite.x, sw.sprite.y, 0x34d399, 64);
    sw.gate.destroy();
    this.switchesActivated += 1;
    this.addScore(200);
    this.objectives[0].label = `Unlock 2 Forest Rune Gates (${this.switchesActivated}/2)`;
    this.emitCaption("sound", `[GATE UNSEALED] Rune Gate ${this.switchesActivated} opened!`, "center");
    if (this.switchesActivated >= 2) {
      this.completeObjective("switches");
      this.checkPortalUnlock();
    }
    this.emitHud();
  }

  private checkPortalUnlock() {
    if (this.switchesActivated >= 2 && this.crystalsCollected >= 4 && !this.portalReady) {
      this.portalReady = true;
      this.emitCaption("dialogue", "All forest seals broken! Approach the East Portal and trace a Circle!", "right");
      this.tweens.add({
        targets: this.portalSprite,
        alpha: 0.95,
        angle: 360,
        duration: 2200,
        repeat: -1,
      });
    }
  }

  protected onShieldActivated() {
    // Shield protects while crossing patrolling wisp lanes
  }

  protected onAttackCast() {
    const bolt = this.physics.add.sprite(this.player.x + 24, this.player.y, "ember_bolt");
    bolt.setVelocityX(520);
    this.switches.forEach((sw, idx) => {
      if (sw.active) return;
      this.physics.add.overlap(bolt, sw.sprite, () => {
        bolt.destroy();
        this.activateSwitch(idx);
      });
    });
    this.time.delayedCall(1800, () => {
      if (bolt.active) bolt.destroy();
    });
  }

  protected onSpecialCast() {
    // Astral Pulse activates any nearby switch within generous range and stuns wisps briefly
    this.switches.forEach((sw, idx) => {
      if (sw.active) return;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, sw.sprite.x, sw.sprite.y);
      if (d <= (this.accessibility?.simplifiedMode ? 500 : 230)) {
        this.activateSwitch(idx);
      }
    });
  }

  protected onPortalCast() {
    if (!this.portalReady) {
      this.emitCaption("sound", "[PORTAL SEALED] Unlock both gates and gather all 4 crystals first.", "center");
      return;
    }
    const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.portalSprite.x, this.portalSprite.y);
    if (dist > 260 && !this.accessibility?.simplifiedMode) {
      this.emitCaption("dialogue", "Move closer to the glowing East Portal before channeling!", "right");
      return;
    }
    this.completeObjective("portal");
    this.addScore(400);
    this.spawnRingBurst(this.portalSprite.x, this.portalSprite.y, 0x34d399, 145);
    this.time.delayedCall(550, () => this.finishLevel());
  }

  protected getStallHint(): string {
    if (this.switchesActivated < 2) {
      return "Align horizontally with a glowing square Rune Switch and cast Ember Bolt (Closed Fist / J), or get near it and cast Astral Pulse (Two Fingers / K).";
    }
    if (this.crystalsCollected < 4) {
      return "Walk over all 4 cyan Energy Crystals using WASD or Arrow keys. Raise Shield (Open Palm / Space) when crossing wisps.";
    }
    return "Approach the East Portal and trace a Circle (or press L) to claim the Sigil of Verdance!";
  }

  public update(time: number, delta: number) {
    this.updateBase(time, delta);
  }
}
