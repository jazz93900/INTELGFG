import Phaser from "phaser";
import { ACTION_LABELS, GameActionId } from "../../types";
import { ensureSignverseTextures } from "../visuals/ProceduralTextures";
import { BaseLevelScene } from "./BaseLevelScene";

interface SequenceWave {
  title: string;
  steps: GameActionId[];
}

const WAVES: SequenceWave[] = [
  {
    title: "Harmonic Seal I (3 Runes)",
    steps: ["attack", "shield", "special"],
  },
  {
    title: "Harmonic Seal II (4 Runes)",
    steps: ["shield", "attack", "special", "attack"],
  },
];

export class Level4PortalScene extends BaseLevelScene {
  protected readonly levelNumber = 4;
  protected readonly levelTitle = "The Ancient Portal";

  private pillars: Array<{ sprite: Phaser.GameObjects.Sprite; action: GameActionId; label: Phaser.GameObjects.Text }> = [];
  private grandPortal!: Phaser.GameObjects.Sprite;
  private voidOrbs!: Phaser.Physics.Arcade.Group;
  private bannerText!: Phaser.GameObjects.Text;
  private sequenceDisplay!: Phaser.GameObjects.Text;

  private waveIdx = 0;
  private stepIdx = 0;
  private demonstrating = false;
  private portalAwakened = false;
  private voidTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super({ key: "Level4PortalScene" });
  }

  public create() {
    ensureSignverseTextures(this);
    this.initBaseWorld(0x05091f);

    // Grand Astral Sanctum Circle
    this.add.circle(480, 275, 210, 0x0f172a, 0.7).setStrokeStyle(4, 0xf59e0b, 0.55);
    this.add.circle(480, 275, 130, 0x1e1b4b, 0.55).setStrokeStyle(2, 0x22d3ee, 0.6);

    this.grandPortal = this.add.sprite(480, 275, "portal_ring").setScale(1.45).setAlpha(0.35);

    this.createPlayer(480, 415);

    // Three Elemental Action Pillars (Shield, Attack, Special)
    const pillarConfig: Array<{ x: number; y: number; action: GameActionId; color: number; text: string }> = [
      { x: 240, y: 275, action: "shield", color: 0x22d3ee, text: "SHIELD\n(Open Palm / 1)" },
      { x: 480, y: 120, action: "attack", color: 0xf59e0b, text: "EMBER BOLT\n(Closed Fist / 2)" },
      { x: 720, y: 275, action: "special", color: 0xa855f7, text: "ASTRAL PULSE\n(Two Fingers / 3)" },
    ];

    this.pillars = pillarConfig.map((cfg) => {
      const sprite = this.add.sprite(cfg.x, cfg.y, "rune_node").setScale(1.25).setTint(cfg.color);
      const label = this.add
        .text(cfg.x, cfg.y + 52, cfg.text, {
          fontFamily: "Inter, sans-serif",
          fontSize: "12px",
          align: "center",
          color: "#E2E8F0",
          backgroundColor: "#0F172A",
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5);
      return { sprite, action: cfg.action, label };
    });

    this.voidOrbs = this.physics.add.group();

    this.bannerText = this.add
      .text(480, 32, "Watch the glowing Elemental Pillar sequence, then cast the matching spells!", {
        fontFamily: "Inter, sans-serif",
        fontSize: "16px",
        color: "#FEF3C7",
        backgroundColor: "#1E1B4B",
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.sequenceDisplay = this.add
      .text(480, 505, "", {
        fontFamily: "JetBrains Mono, monospace",
        fontSize: "14px",
        color: "#A5F3FC",
        backgroundColor: "#090E26",
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(20);

    this.objectives = [
      { id: "wave1", label: "Complete Harmonic Seal I (3-spell sequence)", completed: false },
      { id: "wave2", label: "Complete Harmonic Seal II (4-spell sequence)", completed: false },
      { id: "portal", label: "Awaken the Grand Ancient Portal (Circular Motion / L)", completed: false },
    ];

    this.waveIdx = 0;
    this.stepIdx = 0;
    this.portalAwakened = false;

    this.physics.add.overlap(this.player, this.voidOrbs, (_p, oObj) => {
      const orb = oObj as Phaser.Physics.Arcade.Sprite;
      orb.destroy();
      this.damagePlayer(14, "Void Surge");
    });

    this.voidTimer = this.time.addEvent({
      delay: this.accessibility?.extendedTiming ? 4500 : 3400,
      loop: true,
      callback: () => {
        if (this.demonstrating || this.portalAwakened || this.levelFinished) return;
        const fromLeft = Phaser.Math.Between(0, 1) === 0;
        const dir: "left" | "right" = fromLeft ? "left" : "right";
        this.emitThreat(dir, `Void Surge approaching from ${dir.toUpperCase()}`);
        const orb = this.voidOrbs.create(fromLeft ? 30 : 930, this.player.y, "shadow_orb") as Phaser.Physics.Arcade.Sprite;
        orb.setVelocityX(fromLeft ? 190 : -190);
      },
    });

    this.playWaveDemonstration(0);
    this.emitHud();
  }

  private playWaveDemonstration(idx: number) {
    this.waveIdx = idx;
    this.stepIdx = 0;
    this.demonstrating = true;
    const wave = WAVES[idx];

    this.bannerText.setText(`${wave.title}: Observe the Pillar Sequence...`);
    this.sequenceDisplay.setText("Observing sequence...");
    this.emitCaption("dialogue", `${wave.title}: Watch which pillars ignite in order.`, "center");

    const stepDelay = this.accessibility?.extendedTiming ? 1050 : 780;

    wave.steps.forEach((action, i) => {
      this.time.delayedCall(550 + i * stepDelay, () => {
        if (this.levelFinished) return;
        const pillar = this.pillars.find((p) => p.action === action);
        if (pillar) {
          this.spawnRingBurst(pillar.sprite.x, pillar.sprite.y, 0xfde68a, 78);
          this.tweens.add({
            targets: pillar.sprite,
            scale: 1.65,
            duration: 240,
            yoyo: true,
          });
        }
        this.emitCaption("sound", `[RUNE ${i + 1}] ${ACTION_LABELS[action].name}`, "center");
      });
    });

    this.time.delayedCall(750 + wave.steps.length * stepDelay, () => {
      if (this.levelFinished) return;
      this.demonstrating = false;
      this.updateSequenceHud();
      this.expectedActionPrompt = { action: wave.steps[0], sinceMs: this.time.now };
      this.bannerText.setText(`${wave.title}: Cast the sequence now!`);
    });
  }

  private updateSequenceHud() {
    const wave = WAVES[this.waveIdx];
    if (!wave) return;
    const formatted = wave.steps
      .map((s, i) => {
        const name = ACTION_LABELS[s].name.split(" ")[0].toUpperCase();
        if (i < this.stepIdx) return `[✓ ${name}]`;
        if (i === this.stepIdx) return `[▶ ${name}]`;
        return `[ ${name} ]`;
      })
      .join("  →  ");
    this.sequenceDisplay.setText(formatted);
  }

  private handleSequenceCast(action: GameActionId) {
    if (this.demonstrating || this.portalAwakened || this.levelFinished) return;
    if (action === "portal") return;

    const wave = WAVES[this.waveIdx];
    const expected = wave.steps[this.stepIdx];

    if (action === expected) {
      const pillar = this.pillars.find((p) => p.action === action);
      if (pillar) this.spawnRingBurst(pillar.sprite.x, pillar.sprite.y, 0x22d3ee, 85);
      this.stepIdx += 1;
      this.addScore(180);
      this.updateSequenceHud();

      if (this.stepIdx >= wave.steps.length) {
        this.completeObjective(this.waveIdx === 0 ? "wave1" : "wave2");
        if (this.waveIdx + 1 < WAVES.length) {
          this.emitCaption("dialogue", "Seal I harmonized! Preparing Seal II...", "center");
          this.time.delayedCall(900, () => this.playWaveDemonstration(this.waveIdx + 1));
        } else {
          this.unlockGrandPortal();
        }
      } else {
        this.expectedActionPrompt = { action: wave.steps[this.stepIdx], sinceMs: this.time.now };
      }
    } else {
      this.combo = 0;
      this.emitCaption(
        "danger",
        `[SEQUENCE MISMATCH] Expected ${ACTION_LABELS[expected].name}. Step stays ready!`,
        "center"
      );
      this.expectedActionPrompt = { action: expected, sinceMs: this.time.now };
    }
    this.emitHud();
  }

  private unlockGrandPortal() {
    this.portalAwakened = true;
    this.voidTimer?.remove(false);
    this.voidOrbs.clear(true, true);
    this.expectedActionPrompt = { action: "portal", sinceMs: this.time.now };
    this.bannerText.setText("ALL SEALS ALIGNED! Perform Circular Sweep (or press L) to awaken the Ancient Portal!");
    this.sequenceDisplay.setText("FINAL INVOCATION: CIRCULAR SWEEP / L");
    this.emitCaption("dialogue", "All Four Elemental Pillars resonate! Invoke the Ancient Portal now!", "center");

    this.tweens.add({
      targets: this.grandPortal,
      alpha: 1,
      angle: 360,
      scale: 1.7,
      duration: 2000,
      repeat: -1,
    });
  }

  protected onShieldActivated() {
    this.handleSequenceCast("shield");
  }

  protected onAttackCast() {
    const bolt = this.physics.add.sprite(this.player.x, this.player.y - 24, "ember_bolt");
    bolt.setVelocityY(-450);
    this.time.delayedCall(800, () => bolt.destroy());
    this.handleSequenceCast("attack");
  }

  protected onSpecialCast() {
    this.handleSequenceCast("special");
  }

  protected onPortalCast() {
    if (!this.portalAwakened) {
      this.emitCaption("sound", "[PORTAL DORMANT] Complete both Harmonic Seals first!", "center");
      return;
    }
    this.completeObjective("portal");
    this.addScore(600);
    this.spawnRingBurst(480, 275, 0xfde68a, 220);
    this.emitCaption("dialogue", "THE FIVE SIGILS ARE AWAKENED! Light returns to the realm!", "center");
    this.time.delayedCall(750, () => this.finishLevel());
  }

  protected getStallHint(): string {
    if (this.portalAwakened) {
      return "Trace a full Circle in front of the webcam (or press L / 4) to restore the Grand Ancient Portal!";
    }
    const wave = WAVES[this.waveIdx];
    const next = wave?.steps[this.stepIdx];
    if (next) {
      return `Next spell in the sequence is ${ACTION_LABELS[next].name} (${ACTION_LABELS[next].keyHint}). Watch the bottom sequence bar!`;
    }
    return "Follow the highlighted spell in the bottom sequence bar.";
  }

  public update(time: number, delta: number) {
    this.updateBase(time, delta);
    this.voidOrbs.getChildren().forEach((o) => {
      const sp = o as Phaser.Physics.Arcade.Sprite;
      if (sp.x < -30 || sp.x > 990) sp.destroy();
    });
  }
}
