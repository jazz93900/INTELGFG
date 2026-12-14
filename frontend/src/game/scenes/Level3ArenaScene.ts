import Phaser from "phaser";
import { ensureSignverseTextures } from "../visuals/ProceduralTextures";
import { BaseLevelScene } from "./BaseLevelScene";

export class Level3ArenaScene extends BaseLevelScene {
  protected readonly levelNumber = 3;
  protected readonly levelTitle = "The Shadow Arena";

  private boss!: Phaser.Physics.Arcade.Sprite;
  private bossHp = 120;
  private bossMaxHp = 120;
  private bossArmor = 2; // Shattered by Astral Pulse (Two Fingers)
  private bossBarBg!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private armorBadge!: Phaser.GameObjects.Text;
  private shadowBolts!: Phaser.Physics.Arcade.Group;
  private portalSprite!: Phaser.GameObjects.Sprite;
  private bossDefeated = false;
  private attackTimer?: Phaser.Time.TimerEvent;
  private parriedCount = 0;

  constructor() {
    super({ key: "Level3ArenaScene" });
  }

  public create() {
    ensureSignverseTextures(this);
    this.initBaseWorld(0x110924);

    // Arena rune circle
    this.add.circle(480, 285, 230, 0x1e1038, 0.55).setStrokeStyle(3, 0x9333ea, 0.55);

    this.createPlayer(200, 285);

    this.bossHp = 120;
    this.bossArmor = 2;
    this.bossDefeated = false;
    this.parriedCount = 0;

    this.boss = this.physics.add.sprite(740, 285, "shadow_wraith");
    this.boss.setScale(1.65);
    this.boss.setImmovable(true);
    this.tweens.add({
      targets: this.boss,
      y: 230,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    // Boss HP Bar & Armor Status (visual + color-independent text)
    this.bossBarBg = this.add.rectangle(740, 140, 170, 14, 0x1f2937).setStrokeStyle(2, 0xa855f7);
    this.bossBarFill = this.add.rectangle(740, 140, 166, 10, 0xc084fc);
    this.armorBadge = this.add
      .text(740, 118, "SHADOW ARMOR: 2 LAYERS (Use Astral Pulse)", {
        fontFamily: "Inter, sans-serif",
        fontSize: "12px",
        color: "#FDE68A",
        backgroundColor: "#2E1065",
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5);

    this.shadowBolts = this.physics.add.group();
    this.portalSprite = this.add.sprite(740, 285, "portal_ring").setAlpha(0);

    this.objectives = [
      { id: "parry", label: "Block 2 Shadow Lances with Arcane Shield (0/2)", completed: false },
      { id: "armor", label: "Break Shadow Armor with Astral Pulse (0/2)", completed: false },
      { id: "defeat", label: "Defeat the Umbral Warden with Ember Bolts", completed: false },
      { id: "portal", label: "Seal the Shadow Rift (Circular Motion / L)", completed: false },
    ];

    this.physics.add.overlap(this.player, this.shadowBolts, (_p, bObj) => {
      const bolt = bObj as Phaser.Physics.Arcade.Sprite;
      bolt.destroy();
      if (this.shieldActive) {
        this.parriedCount += 1;
        this.damageBoss(12, true); // Reflected arcane damage!
        this.addScore(150);
        this.energy = Math.min(this.maxEnergy, this.energy + 18);
        this.objectives[0].label = `Block 2 Shadow Lances with Arcane Shield (${Math.min(2, this.parriedCount)}/2)`;
        this.emitCaption("sound", `[PARRIED] Reflected Shadow Lance back at Warden!`, "center");
        if (this.parriedCount >= 2) this.completeObjective("parry");
        this.emitHud();
      } else {
        this.damagePlayer(18, "Shadow Lance");
      }
    });

    const telegraphInterval = this.accessibility?.extendedTiming ? 3600 : 2700;
    this.attackTimer = this.time.addEvent({
      delay: telegraphInterval,
      loop: true,
      callback: () => this.telegraphAndFire(),
    });

    this.emitCaption("dialogue", "Umbral Warden appears! Watch directional attack rings and raise your Shield!", "right");
    this.emitHud();
  }

  private telegraphAndFire() {
    if (this.bossDefeated || this.levelFinished) return;

    const fromTop = Phaser.Math.Between(0, 1) === 1;
    const dir: "right" | "top" = fromTop ? "top" : "right";
    const startX = dir === "right" ? this.boss.x - 30 : this.player.x;
    const startY = dir === "right" ? this.player.y : 70;

    // Clear visual directional telegraph ring
    const warning = this.add.circle(startX, startY, 26, 0xef4444, 0.25);
    warning.setStrokeStyle(3, 0xfbbf24, 1);
    const label = this.add
      .text(startX, startY - 34, "INCOMING!", {
        fontFamily: "Inter, sans-serif",
        fontSize: "12px",
        color: "#FCA5A5",
        backgroundColor: "#450A0A",
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5);

    this.emitThreat(dir, `Shadow Lance charging from ${dir.toUpperCase()}`);
    this.emitCaption("danger", `[SOUND: Shadow Lance charging from ${dir.toUpperCase()}!]`, dir);
    this.expectedActionPrompt = { action: "shield", sinceMs: this.time.now };

    const telegraphMs = this.accessibility?.extendedTiming ? 1350 : 900;
    this.time.delayedCall(telegraphMs, () => {
      warning.destroy();
      label.destroy();
      if (this.bossDefeated || this.levelFinished) return;

      const orb = this.shadowBolts.create(startX, startY, "shadow_orb") as Phaser.Physics.Arcade.Sprite;
      const speed = this.accessibility?.extendedTiming ? 220 : 290;
      this.physics.moveToObject(orb, this.player, speed);
    });
  }

  private damageBoss(amount: number, bypassArmor = false) {
    if (this.bossDefeated) return;
    const effective = this.bossArmor > 0 && !bypassArmor ? Math.max(4, Math.floor(amount * 0.3)) : amount;
    this.bossHp = Math.max(0, this.bossHp - effective);

    const ratio = this.bossHp / this.bossMaxHp;
    this.bossBarFill.width = Math.max(2, 166 * ratio);
    this.boss.setTintFill(0xffffff);
    this.time.delayedCall(90, () => {
      if (this.boss.active) this.boss.clearTint();
    });

    if (this.bossHp <= 0) {
      this.bossDefeated = true;
      this.attackTimer?.remove(false);
      this.shadowBolts.clear(true, true);
      this.completeObjective("defeat");
      this.spawnRingBurst(this.boss.x, this.boss.y, 0xf59e0b, 140);
      this.boss.setVisible(false);
      this.bossBarBg.setVisible(false);
      this.bossBarFill.setVisible(false);
      this.armorBadge.setText("WARDEN BANISHED — SEAL THE RIFT!");
      this.expectedActionPrompt = { action: "portal", sinceMs: this.time.now };
      this.emitCaption("dialogue", "The Umbral Warden falls! Trace a Circle (or press L) to seal the Shadow Rift!", "right");
      this.tweens.add({
        targets: this.portalSprite,
        alpha: 0.95,
        angle: 360,
        duration: 2000,
        repeat: -1,
      });
    }
  }

  protected onShieldActivated() {
    this.markProgress();
  }

  protected onAttackCast() {
    const bolt = this.physics.add.sprite(this.player.x + 26, this.player.y, "ember_bolt");
    this.physics.moveToObject(bolt, this.boss, 520);

    this.physics.add.overlap(bolt, this.boss, () => {
      bolt.destroy();
      if (this.bossDefeated) return;
      this.damageBoss(22, false);
      this.addScore(110);
      this.emitCaption(
        "sound",
        this.bossArmor > 0
          ? "[ARMOR RESISTED] Cast Astral Pulse (Two Fingers / K) to shatter armor!"
          : "[DIRECT HIT] Ember Bolt struck the Umbral Warden!",
        "right"
      );
      this.emitHud();
    });

    this.time.delayedCall(1800, () => {
      if (bolt.active) bolt.destroy();
    });
  }

  protected onSpecialCast() {
    if (this.bossDefeated) return;
    if (this.bossArmor > 0) {
      this.bossArmor -= 1;
      this.addScore(220);
      this.damageBoss(16, true);
      const broken = 2 - this.bossArmor;
      this.objectives[1].label = `Break Shadow Armor with Astral Pulse (${broken}/2)`;
      this.armorBadge.setText(
        this.bossArmor > 0
          ? `SHADOW ARMOR: ${this.bossArmor} LAYER LEFT`
          : "ARMOR SHATTERED — FIRE EMBER BOLTS!"
      );
      this.emitCaption("sound", `[ARMOR SHATTERED] Warden armor reduced!`, "right");
      if (this.bossArmor <= 0) this.completeObjective("armor");
    } else {
      this.damageBoss(20, true);
      this.addScore(140);
    }
    this.emitHud();
  }

  protected onPortalCast() {
    if (!this.bossDefeated) {
      this.emitCaption("sound", "[RIFT UNSTABLE] Defeat the Umbral Warden before sealing the rift.", "center");
      return;
    }
    this.completeObjective("portal");
    this.addScore(450);
    this.spawnRingBurst(this.portalSprite.x, this.portalSprite.y, 0xa855f7, 160);
    this.time.delayedCall(600, () => this.finishLevel());
  }

  protected getStallHint(): string {
    if (this.bossArmor > 0) {
      return "Use Astral Pulse (Two Fingers / K) twice to shatter the Warden's Shadow Armor, and Open Palm (Space) to parry incoming lances!";
    }
    if (!this.bossDefeated) {
      return "The Warden's armor is down! Fire Ember Bolts (Closed Fist / J) while blocking attacks with Shield.";
    }
    return "Trace a Circle in the air (or press L) to seal the Shadow Rift and claim the Ember & Shadow Sigils!";
  }

  public update(time: number, delta: number) {
    this.updateBase(time, delta);
    this.shadowBolts.getChildren().forEach((b) => {
      const sp = b as Phaser.Physics.Arcade.Sprite;
      if (sp.x < -40 || sp.x > 1000 || sp.y < -40 || sp.y > 600) sp.destroy();
    });
  }
}
