import Phaser from "phaser";
import { AccessibilitySettings, GameActionId, VisualCaption } from "../../types";

export interface ObjectiveItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface HudSnapshot {
  levelNumber: number;
  levelTitle: string;
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  score: number;
  combo: number;
  elapsedSec: number;
  objectives: ObjectiveItem[];
  shieldActive: boolean;
  lastSpell: GameActionId | null;
}

export interface LevelCompletionSummary {
  levelNumber: number;
  score: number;
  durationSec: number;
  spellsCast: number;
  stars: number;
}

export interface DirectionalThreat {
  id: string;
  direction: "left" | "right" | "top";
  label: string;
}

export interface GameBridge {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCaption: (caption: VisualCaption) => void;
  onThreat: (threat: DirectionalThreat) => void;
  onLevelComplete: (summary: LevelCompletionSummary) => void;
  onGameOver: (score: number) => void;
  onPuzzleStall: (levelNumber: number, hintText: string) => void;
  onActionExpectationResult: (
    expectedAction: GameActionId,
    success: boolean,
    responseMs: number
  ) => void;
}

export abstract class BaseLevelScene extends Phaser.Scene {
  protected bridge!: GameBridge;
  protected accessibility!: AccessibilitySettings;
  protected player!: Phaser.Physics.Arcade.Sprite;
  protected shieldBubble!: Phaser.GameObjects.Arc;
  protected shieldRing!: Phaser.GameObjects.Arc;
  protected cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  protected wasd?: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };

  protected health = 100;
  protected maxHealth = 100;
  protected energy = 100;
  protected maxEnergy = 100;
  protected score = 0;
  protected combo = 0;
  protected spellsCast = 0;
  protected startTimeMs = 0;
  protected shieldActive = false;
  protected shieldUntilMs = 0;
  protected lastSpell: GameActionId | null = null;
  protected lastSpellTime: Record<GameActionId, number> = {
    shield: 0,
    attack: 0,
    special: 0,
    portal: 0,
  };
  protected objectives: ObjectiveItem[] = [];
  protected levelFinished = false;
  protected lastProgressMs = 0;
  protected stallNotifiedCount = 0;
  protected expectedActionPrompt: { action: GameActionId; sinceMs: number } | null = null;

  protected abstract readonly levelNumber: number;
  protected abstract readonly levelTitle: string;

  public configure(bridge: GameBridge, accessibility: AccessibilitySettings) {
    this.bridge = bridge;
    this.accessibility = accessibility;
  }

  public updateAccessibility(accessibility: AccessibilitySettings) {
    this.accessibility = accessibility;
  }

  protected initBaseWorld(bgColor = 0x070b1e) {
    if (!this.bridge && this.game?.registry) {
      const regBridge = this.game.registry.get("bridge") as GameBridge | undefined;
      if (regBridge) this.bridge = regBridge;
    }
    if (!this.accessibility && this.game?.registry) {
      const regAcc = this.game.registry.get("accessibility") as AccessibilitySettings | undefined;
      if (regAcc) this.accessibility = regAcc;
    }
    this.cameras.main.setBackgroundColor(
      this.accessibility?.highContrast ? 0x02040a : bgColor
    );
    this.health = 100;
    this.energy = 100;
    this.score = 0;
    this.combo = 0;
    this.spellsCast = 0;
    this.levelFinished = false;
    this.startTimeMs = this.time.now;
    this.lastProgressMs = this.time.now;
    this.stallNotifiedCount = 0;
    this.shieldActive = false;

    this.createStarfield();
    this.setupKeyboard();
  }

  protected createPlayer(x: number, y: number) {
    this.player = this.physics.add.sprite(x, y, "mage");
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(10);
    this.player.setCircle(22, 10, 10);

    this.shieldBubble = this.add.circle(x, y, 42, 0x22d3ee, 0.22);
    this.shieldBubble.setStrokeStyle(3, 0x22d3ee, 0.9);
    this.shieldBubble.setVisible(false);
    this.shieldBubble.setDepth(11);

    this.shieldRing = this.add.circle(x, y, 50);
    this.shieldRing.setStrokeStyle(2, 0xfde68a, 0.55);
    this.shieldRing.setVisible(false);
    this.shieldRing.setDepth(11);
  }

  private createStarfield() {
    const count =
      this.accessibility?.animationIntensity === "minimal"
        ? 25
        : this.accessibility?.animationIntensity === "reduced"
        ? 45
        : 80;
    for (let i = 0; i < count; i++) {
      const x = Phaser.Math.Between(10, 950);
      const y = Phaser.Math.Between(10, 530);
      const r = Phaser.Math.FloatBetween(1, 2.5);
      const color = Phaser.Utils.Array.GetRandom([0x22d3ee, 0xa855f7, 0xfde68a, 0xffffff]);
      const star = this.add.circle(x, y, r, color, Phaser.Math.FloatBetween(0.25, 0.8));
      if (this.accessibility?.animationIntensity === "full") {
        this.tweens.add({
          targets: star,
          alpha: 0.15,
          duration: Phaser.Math.Between(1200, 2600),
          yoyo: true,
          repeat: -1,
        });
      }
    }
  }

  private setupKeyboard() {
    if (!this.input.keyboard) return;
    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = {
      up: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };
  }

  public triggerAction(action: GameActionId) {
    if (this.levelFinished || this.scene.isPaused()) return;
    const now = this.time.now;

    // Cooldown gating prevents accidental double-firing
    const cooldown = action === "shield" ? 450 : action === "portal" ? 900 : 380;
    if (now - this.lastSpellTime[action] < cooldown) return;
    this.lastSpellTime[action] = now;
    this.lastSpell = action;
    this.spellsCast += 1;

    if (this.expectedActionPrompt) {
      const responseMs = Math.max(120, now - this.expectedActionPrompt.sinceMs);
      const isExpected = this.expectedActionPrompt.action === action;
      this.bridge?.onActionExpectationResult(this.expectedActionPrompt.action, isExpected, responseMs);
      if (isExpected) this.expectedActionPrompt = null;
    }

    if (action === "shield") {
      this.activateShield();
    } else if (action === "attack") {
      this.castAttackSpell();
    } else if (action === "special") {
      this.castSpecialSpell();
    } else if (action === "portal") {
      this.castPortalSpell();
    }

    this.emitHud();
  }

  protected activateShield() {
    const duration = this.accessibility?.extendedTiming ? 2600 : 1850;
    this.shieldActive = true;
    this.shieldUntilMs = this.time.now + duration;
    this.shieldBubble.setVisible(true);
    this.shieldRing.setVisible(true);
    this.emitCaption("spell", "Arcane Shield raised!", "center");
    this.spawnRingBurst(this.player.x, this.player.y, 0x22d3ee, 56);
    this.onShieldActivated();
  }

  protected castAttackSpell() {
    this.emitCaption("spell", "Ember Bolt unleashed!", "center");
    this.onAttackCast();
  }

  protected castSpecialSpell() {
    if (this.energy < 15) {
      this.emitCaption("sound", "[ENERGY LOW] Regenerating Astral Mana...", "center");
      return;
    }
    this.energy = Math.max(0, this.energy - 15);
    this.spawnRingBurst(this.player.x, this.player.y, 0xa855f7, 130);
    this.emitCaption("spell", "Astral Pulse shockwave!", "center");
    this.onSpecialCast();
  }

  protected castPortalSpell() {
    this.spawnRingBurst(this.player.x, this.player.y, 0x38bdf8, 95);
    this.emitCaption("spell", "Channeling Portal Invocation...", "center");
    this.onPortalCast();
  }

  protected abstract onShieldActivated(): void;
  protected abstract onAttackCast(): void;
  protected abstract onSpecialCast(): void;
  protected abstract onPortalCast(): void;
  protected abstract getStallHint(): string;

  protected spawnRingBurst(x: number, y: number, color: number, maxRadius: number) {
    const ring = this.add.circle(x, y, 16);
    ring.setStrokeStyle(4, color, 0.95);
    ring.setDepth(12);
    this.tweens.add({
      targets: ring,
      radius: maxRadius,
      alpha: 0,
      duration: this.accessibility?.animationIntensity === "minimal" ? 180 : 380,
      onComplete: () => ring.destroy(),
    });
  }

  protected addScore(points: number) {
    this.combo += 1;
    const bonus = Math.min(50, (this.combo - 1) * 10);
    this.score += points + bonus;
    this.lastProgressMs = this.time.now;
  }

  protected damagePlayer(amount: number, sourceLabel: string) {
    if (this.shieldActive) {
      this.addScore(40);
      this.energy = Math.min(this.maxEnergy, this.energy + 12);
      this.emitCaption("sound", `[PARRIED] Shield deflected ${sourceLabel}!`, "center");
      this.spawnRingBurst(this.player.x, this.player.y, 0x22d3ee, 72);
      return;
    }

    this.combo = 0;
    this.health = Math.max(0, this.health - amount);
    this.emitCaption("danger", `[HIT] ${sourceLabel} (-${amount} HP)`, "center");
    this.cameras.main.shake(140, 0.006);

    if (this.health <= 0 && !this.levelFinished) {
      this.levelFinished = true;
      this.bridge?.onGameOver(this.score);
    }
    this.emitHud();
  }

  protected completeObjective(id: string) {
    const obj = this.objectives.find((o) => o.id === id);
    if (obj && !obj.completed) {
      obj.completed = true;
      this.lastProgressMs = this.time.now;
      this.emitHud();
    }
  }

  protected markProgress() {
    this.lastProgressMs = this.time.now;
  }

  protected finishLevel() {
    if (this.levelFinished) return;
    this.levelFinished = true;
    const durationSec = Math.max(1, Math.round((this.time.now - this.startTimeMs) / 1000));
    const stars = this.health >= 80 && this.score >= 900 ? 3 : this.score >= 550 ? 2 : 1;
    this.emitCaption("dialogue", `Trial Complete! Sigil awakened!`, "center");
    this.bridge?.onLevelComplete({
      levelNumber: this.levelNumber,
      score: this.score,
      durationSec,
      spellsCast: this.spellsCast,
      stars,
    });
  }

  protected emitCaption(
    type: VisualCaption["type"],
    text: string,
    direction: VisualCaption["direction"] = "center"
  ) {
    this.bridge?.onCaption({
      id: `cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      text,
      direction,
      timestamp: Date.now(),
    });
  }

  protected emitThreat(direction: "left" | "right" | "top", label: string) {
    this.bridge?.onThreat({
      id: `thr-${Date.now()}`,
      direction,
      label,
    });
  }

  protected emitHud() {
    this.bridge?.onHudUpdate({
      levelNumber: this.levelNumber,
      levelTitle: this.levelTitle,
      health: this.health,
      maxHealth: this.maxHealth,
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      score: this.score,
      combo: this.combo,
      elapsedSec: Math.max(0, Math.round((this.time.now - this.startTimeMs) / 1000)),
      objectives: this.objectives.map((o) => ({ ...o })),
      shieldActive: this.shieldActive,
      lastSpell: this.lastSpell,
    });
  }

  protected updateBase(time: number, delta: number) {
    if (this.levelFinished) return;

    // Energy regeneration
    this.energy = Math.min(this.maxEnergy, this.energy + (delta / 1000) * 6.5);

    // Shield expiry
    if (this.shieldActive && time > this.shieldUntilMs) {
      this.shieldActive = false;
      this.shieldBubble.setVisible(false);
      this.shieldRing.setVisible(false);
    }

    // Player movement (WASD / Arrow keys)
    const speed = 225;
    let vx = 0;
    let vy = 0;
    if (this.cursors?.left.isDown || this.wasd?.left.isDown) vx -= speed;
    if (this.cursors?.right.isDown || this.wasd?.right.isDown) vx += speed;
    if (this.cursors?.up.isDown || this.wasd?.up.isDown) vy -= speed;
    if (this.cursors?.down.isDown || this.wasd?.down.isDown) vy += speed;
    this.player.setVelocity(vx, vy);

    this.shieldBubble.setPosition(this.player.x, this.player.y);
    this.shieldRing.setPosition(this.player.x, this.player.y);

    // Stall detection for AdaptiveEngine
    const stallThreshold = this.accessibility?.extendedTiming ? 22000 : 16000;
    if (
      time - this.lastProgressMs > stallThreshold &&
      this.stallNotifiedCount < 3
    ) {
      this.lastProgressMs = time;
      this.stallNotifiedCount += 1;
      this.bridge?.onPuzzleStall(this.levelNumber, this.getStallHint());
    }
  }
}
