import Phaser from "phaser";
import { ensureSignverseTextures } from "../visuals/ProceduralTextures";
import { BaseLevelScene } from "./BaseLevelScene";

export class Level1SparkScene extends BaseLevelScene {
  protected readonly levelNumber = 1;
  protected readonly levelTitle = "The First Spark";

  private stage = 1; // 1=shield orbs, 2=shatter crystals, 3=ignite runes, 4=open portal
  private orbsBlocked = 0;
  private crystalsDestroyed = 0;
  private runesLit = 0;

  private trainingOrbs!: Phaser.Physics.Arcade.Group;
  private crystals!: Phaser.Physics.Arcade.Group;
  private runes: Array<{ sprite: Phaser.GameObjects.Sprite; lit: boolean }> = [];
  private portalSprite!: Phaser.GameObjects.Sprite;
  private instructionText!: Phaser.GameObjects.Text;
  private orbTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super({ key: "Level1SparkScene" });
  }

  public create() {
    ensureSignverseTextures(this);
    this.initBaseWorld(0x090e26);

    // Floating Sanctuary island visuals
    const island = this.add.ellipse(480, 310, 740, 360, 0x16214d, 0.72);
    island.setStrokeStyle(3, 0x22d3ee, 0.45);
    const innerCircle = this.add.circle(480, 310, 140, 0x1e1b4b, 0.45);
    innerCircle.setStrokeStyle(2, 0xa855f7, 0.5);

    this.createPlayer(240, 310);

    this.trainingOrbs = this.physics.add.group();
    this.crystals = this.physics.add.group();
    this.runes = [];

    this.portalSprite = this.add.sprite(790, 310, "portal_ring");
    this.portalSprite.setAlpha(0.25);
    this.portalSprite.setScale(0.9);

    this.instructionText = this.add
      .text(480, 44, "TRIAL 1/4: Raise your Arcane Shield (Open Palm / Space) to block 2 training orbs!", {
        fontFamily: "Inter, sans-serif",
        fontSize: "17px",
        color: "#E0F2FE",
        backgroundColor: "#0F172A",
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.objectives = [
      { id: "shield", label: "Block 2 Training Orbs with Shield (0/2)", completed: false },
      { id: "attack", label: "Shatter 3 Arcane Crystals with Ember Bolt (0/3)", completed: false },
      { id: "special", label: "Awaken 2 Resonance Runes with Astral Pulse (0/2)", completed: false },
      { id: "portal", label: "Invoke the Sanctuary Portal (Circular Motion / L)", completed: false },
    ];

    this.physics.add.overlap(this.player, this.trainingOrbs, (_p, orbObj) => {
      const orb = orbObj as Phaser.Physics.Arcade.Sprite;
      orb.destroy();
      if (this.shieldActive) {
        this.orbsBlocked += 1;
        this.addScore(120);
        this.emitCaption("sound", `[BLOCKED] Training orb deflected (${this.orbsBlocked}/2)`, "center");
        this.objectives[0].label = `Block 2 Training Orbs with Shield (${Math.min(2, this.orbsBlocked)}/2)`;
        if (this.orbsBlocked >= 2 && this.stage === 1) {
          this.completeObjective("shield");
          this.advanceToStage2();
        }
        this.emitHud();
      } else {
        this.damagePlayer(10, "Training Orb");
        this.expectedActionPrompt = { action: "shield", sinceMs: this.time.now };
      }
    });

    this.startStage1();
    this.emitHud();
  }

  private startStage1() {
    this.stage = 1;
    this.orbsBlocked = 0;
    this.expectedActionPrompt = { action: "shield", sinceMs: this.time.now };
    this.emitCaption("dialogue", "Sanctuary Spirit: Raise an Open Palm to shield against incoming orbs.", "right");

    this.orbTimer = this.time.addEvent({
      delay: this.accessibility?.extendedTiming ? 2800 : 2100,
      loop: true,
      callback: () => {
        if (this.stage !== 1 || this.levelFinished) return;
        this.emitThreat("right", "Training Orb incoming from Right");
        const orb = this.trainingOrbs.create(820, this.player.y, "shadow_orb") as Phaser.Physics.Arcade.Sprite;
        const speed = this.accessibility?.extendedTiming ? -170 : -220;
        orb.setVelocityX(speed);
      },
    });
  }

  private advanceToStage2() {
    this.stage = 2;
    this.orbTimer?.remove(false);
    this.trainingOrbs.clear(true, true);
    this.expectedActionPrompt = { action: "attack", sinceMs: this.time.now };
    this.instructionText.setText("TRIAL 2/4: Cast Ember Bolt (Closed Fist / J) to shatter 3 Arcane Crystals!");
    this.emitCaption("dialogue", "Well defended! Now form a Closed Fist to fire Ember Bolts.", "right");

    const positions = [
      { x: 640, y: 200 },
      { x: 700, y: 310 },
      { x: 640, y: 420 },
    ];
    for (const pos of positions) {
      const c = this.crystals.create(pos.x, pos.y, "crystal") as Phaser.Physics.Arcade.Sprite;
      c.setImmovable(true);
      this.tweens.add({
        targets: c,
        y: pos.y - 10,
        duration: 1100,
        yoyo: true,
        repeat: -1,
      });
    }
  }

  private advanceToStage3() {
    this.stage = 3;
    this.expectedActionPrompt = { action: "special", sinceMs: this.time.now };
    this.instructionText.setText("TRIAL 3/4: Move near the Runes (WASD/Arrows) & cast Astral Pulse (Two Fingers / K)!");
    this.emitCaption("dialogue", "Approach the two Resonance Runes and unleash Astral Pulse.", "center");

    const runePositions = [
      { x: 480, y: 190 },
      { x: 480, y: 430 },
    ];
    for (const pos of runePositions) {
      const r = this.add.sprite(pos.x, pos.y, "rune_node");
      this.runes.push({ sprite: r, lit: false });
    }
  }

  private advanceToStage4() {
    this.stage = 4;
    this.expectedActionPrompt = { action: "portal", sinceMs: this.time.now };
    this.instructionText.setText("TRIAL 4/4: Sweep your hand in a Circle (or press L) to awaken the Sanctuary Portal!");
    this.emitCaption("dialogue", "Now trace a Circular Sweep to open the Sanctuary Portal and claim the Sigil of Spark!", "right");
    this.tweens.add({
      targets: this.portalSprite,
      alpha: 0.9,
      angle: 360,
      duration: 2400,
      repeat: -1,
    });
  }

  protected onShieldActivated() {
    if (this.stage === 1) {
      this.markProgress();
    }
  }

  protected onAttackCast() {
    const bolt = this.physics.add.sprite(this.player.x + 28, this.player.y, "ember_bolt");
    bolt.setVelocityX(520);
    bolt.setDepth(9);

    this.physics.add.overlap(bolt, this.crystals, (bObj, cObj) => {
      bObj.destroy();
      const crystal = cObj as Phaser.Physics.Arcade.Sprite;
      this.spawnRingBurst(crystal.x, crystal.y, 0x22d3ee, 48);
      crystal.destroy();
      this.crystalsDestroyed += 1;
      this.addScore(150);
      this.objectives[1].label = `Shatter 3 Arcane Crystals with Ember Bolt (${this.crystalsDestroyed}/3)`;
      this.emitCaption("sound", `[CRYSTAL SHATTERED] (${this.crystalsDestroyed}/3)`, "right");
      if (this.crystalsDestroyed >= 3 && this.stage === 2) {
        this.completeObjective("attack");
        this.advanceToStage3();
      }
      this.emitHud();
    });

    this.time.delayedCall(2000, () => {
      if (bolt.active) bolt.destroy();
    });
  }

  protected onSpecialCast() {
    if (this.stage !== 3) return;
    for (const rune of this.runes) {
      const dist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        rune.sprite.x,
        rune.sprite.y
      );
      const maxRange = this.accessibility?.simplifiedMode ? 600 : 260;
      if (!rune.lit && dist <= maxRange) {
        rune.lit = true;
        rune.sprite.setTint(0x22d3ee);
        this.spawnRingBurst(rune.sprite.x, rune.sprite.y, 0xa855f7, 64);
        this.runesLit += 1;
        this.addScore(180);
      }
    }
    this.objectives[2].label = `Awaken 2 Resonance Runes with Astral Pulse (${this.runesLit}/2)`;
    if (this.runesLit >= 2) {
      this.completeObjective("special");
      this.advanceToStage4();
    }
    this.emitHud();
  }

  protected onPortalCast() {
    if (this.stage !== 4) return;
    this.completeObjective("portal");
    this.addScore(350);
    this.spawnRingBurst(this.portalSprite.x, this.portalSprite.y, 0xfde68a, 140);
    this.time.delayedCall(550, () => this.finishLevel());
  }

  protected getStallHint(): string {
    if (this.stage === 1) return "Hold Open Palm (or Space / 1) right before the glowing orb reaches you.";
    if (this.stage === 2) return "Make a Closed Fist (or press J / 2) aligned horizontally with the cyan crystals (move with WASD/Arrows).";
    if (this.stage === 3) return "Walk near the purple square runes and show Two Fingers (or press K / 3).";
    return "Trace a full circle in the air with your hand (or press L / 4) to awaken the Sanctuary Portal!";
  }

  public update(time: number, delta: number) {
    this.updateBase(time, delta);
    this.trainingOrbs.getChildren().forEach((o) => {
      const sp = o as Phaser.Physics.Arcade.Sprite;
      if (sp.x < -30) sp.destroy();
    });
  }
}
