import * as THREE from "three";
import { soundEngine } from "../audio/SoundEngine";
import {
  DirectionalThreat,
  GameBridge,
  HudSnapshot,
  ObjectiveItem,
} from "../game/scenes/BaseLevelScene";
import { AccessibilitySettings, GameActionId, VisualCaption } from "../types";
import { CharacterRig3D } from "./CharacterRig3D";
import { ElementalVFXManager, ShieldDomeRig } from "./ElementalVFX3D";
import { ThreeEngine } from "./ThreeEngine";

export type { DirectionalThreat, GameBridge, HudSnapshot, ObjectiveItem };

/**
 * Abstract base class for all four 3D elemental levels.
 * Manages player movement, elemental spell cooldowns, shield parry, adaptive stall detection,
 * and shared 3D lifecycle hooks.
 */
export abstract class BaseLevel3D {
  protected engine: ThreeEngine;
  protected vfx: ElementalVFXManager;
  protected bridge: GameBridge;
  protected accessibility: AccessibilitySettings;

  protected playerRig: CharacterRig3D;
  protected shieldRig: ShieldDomeRig;
  protected playerPos = new THREE.Vector3(-6, 0, 0);
  protected playerVelY = 0;
  protected isGrounded = true;
  protected lastJumpSec = -10;
  protected gestureMove = { x: 0, z: 0 };
  protected playerFacing = Math.PI / 2; // Facing +X by default
  protected arenaBounds = { minX: -10.5, maxX: 10.5, minZ: -5.6, maxZ: 5.6 };

  protected health = 100;
  protected maxHealth = 100;
  protected energy = 100;
  protected maxEnergy = 100;
  protected score = 0;
  protected combo = 0;
  protected spellsCast = 0;
  protected elapsedSec = 0;
  protected shieldActive = false;
  protected shieldUntilSec = 0;
  protected lastSpell: GameActionId | null = null;
  protected lastSpellSec: Record<GameActionId, number> = {
    shield: -10,
    attack: -10,
    special: -10,
    portal: -10,
  };

  protected objectives: ObjectiveItem[] = [];
  protected levelFinished = false;
  protected lastProgressSec = 0;
  protected stallNotifiedCount = 0;
  protected expectedActionPrompt: { action: GameActionId; sinceSec: number } | null = null;

  private keysDown = new Set<string>();
  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private blurHandler: () => void;
  private scheduledTimers: number[] = [];

  public abstract readonly levelNumber: number;
  public abstract readonly levelTitle: string;

  constructor(
    engine: ThreeEngine,
    bridge: GameBridge,
    accessibility: AccessibilitySettings
  ) {
    this.engine = engine;
    this.vfx = new ElementalVFXManager(engine.scene);
    this.bridge = bridge;
    this.accessibility = accessibility;

    this.playerRig = new CharacterRig3D({
      archetype: "player_mage",
      primaryColor: 0x1e293b,
      accentColor: 0x22d3ee,
      scale: 0.95,
    });
    this.engine.scene.add(this.playerRig.group);

    this.shieldRig = this.vfx.createShieldDome(0x22d3ee);

    this.keyDownHandler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      this.keysDown.add(e.key.toLowerCase());
    };
    this.keyUpHandler = (e: KeyboardEvent) => {
      this.keysDown.delete(e.key.toLowerCase());
    };
    this.blurHandler = () => {
      this.keysDown.clear();
    };

    window.addEventListener("keydown", this.keyDownHandler);
    window.addEventListener("keyup", this.keyUpHandler);
    window.addEventListener("blur", this.blurHandler);
  }

  public init() {
    this.health = 100;
    this.energy = 100;
    this.score = 0;
    this.combo = 0;
    this.spellsCast = 0;
    this.elapsedSec = 0;
    this.playerPos.y = 0;
    this.playerVelY = 0;
    this.isGrounded = true;
    this.lastJumpSec = -10;
    this.gestureMove = { x: 0, z: 0 };
    this.levelFinished = false;
    this.lastProgressSec = 0;
    this.stallNotifiedCount = 0;
    this.shieldActive = false;
    this.shieldRig.setVisible(false);

    this.onInit();
    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.playerFacing;
    this.shieldRig.group.position.copy(this.playerPos);
    this.emitHud();
  }

  protected abstract onInit(): void;
  protected abstract onUpdate(dt: number, elapsed: number): void;
  protected abstract onShieldActivated(): void;
  protected abstract onAttackCast(): void;
  protected abstract onSpecialCast(): void;
  protected abstract onPortalCast(): void;
  protected abstract getStallHint(): string;

  public updateAccessibility(settings: AccessibilitySettings) {
    this.accessibility = settings;
    this.engine.updateAccessibility(settings);
  }

  public setGestureMovement(move: { x: number; z: number; jump?: boolean }) {
    if (this.levelFinished) return;
    this.gestureMove.x = THREE.MathUtils.clamp(move.x, -1, 1);
    this.gestureMove.z = THREE.MathUtils.clamp(move.z, -1, 1);
    if (move.jump) {
      this.triggerJump();
    }
  }

  public triggerJump() {
    if (this.levelFinished || !this.isGrounded || this.elapsedSec - this.lastJumpSec < 0.45) {
      return;
    }
    this.isGrounded = false;
    this.playerVelY = 8.8;
    this.lastJumpSec = this.elapsedSec;
    this.playerRig.setPose("jump", 0.55);
    soundEngine.playSfx("jump");
    this.vfx.spawnShockwaveRing(
      new THREE.Vector3(this.playerPos.x, 0.12, this.playerPos.z),
      0x38bdf8,
      2.4,
      0.35
    );
    this.emitCaption("spell", "Arcane Leap!", "center");
  }

  public triggerAction(action: GameActionId) {
    if (this.levelFinished) return;

    const cooldown = action === "shield" ? 0.45 : action === "portal" ? 0.9 : 0.38;
    if (this.elapsedSec - this.lastSpellSec[action] < cooldown) return;
    this.lastSpellSec[action] = this.elapsedSec;
    this.lastSpell = action;
    this.spellsCast += 1;

    if (this.expectedActionPrompt) {
      const responseMs = Math.max(120, Math.round((this.elapsedSec - this.expectedActionPrompt.sinceSec) * 1000));
      const isExpected = this.expectedActionPrompt.action === action;
      this.bridge?.onActionExpectationResult(
        this.expectedActionPrompt.action,
        isExpected,
        responseMs
      );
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
    const duration = this.accessibility?.extendedTiming ? 2.6 : 1.85;
    this.shieldActive = true;
    this.shieldUntilSec = this.elapsedSec + duration;
    this.shieldRig.setVisible(true);
    this.playerRig.setPose("shield", 0.45);
    soundEngine.playSfx("shield");
    this.emitCaption("spell", "Arcane Shield raised!", "center");
    this.vfx.spawnShockwaveRing(this.playerPos, 0x22d3ee, 3.0, 0.38);
    this.onShieldActivated();
  }

  protected castAttackSpell() {
    this.playerRig.setPose("cast", 0.35);
    soundEngine.playSfx("attack");
    this.emitCaption("spell", "Ember Bolt unleashed!", "center");
    this.onAttackCast();
  }

  protected castSpecialSpell() {
    if (this.energy < 15) {
      this.emitCaption("sound", "[ENERGY LOW] Regenerating Astral Mana...", "center");
      return;
    }
    this.energy = Math.max(0, this.energy - 15);
    this.playerRig.setPose("cast", 0.45);
    soundEngine.playSfx("special");
    this.vfx.spawnShockwaveRing(this.playerPos, 0xa855f7, 6.4, 0.55);
    this.vfx.spawnBurst(
      new THREE.Vector3(this.playerPos.x, 1.0, this.playerPos.z),
      0xa855f7,
      28,
      6.0,
      0.6
    );
    this.engine.triggerShake(0.28);
    this.emitCaption("spell", "Astral Pulse shockwave!", "center");
    this.onSpecialCast();
  }

  protected castPortalSpell() {
    this.playerRig.setPose("cast", 0.55);
    soundEngine.playSfx("portal");
    this.vfx.spawnShockwaveRing(this.playerPos, 0x38bdf8, 4.6, 0.55);
    this.emitCaption("spell", "Channeling Portal Invocation...", "center");
    this.onPortalCast();
  }

  public update(dt: number) {
    if (this.levelFinished) {
      this.vfx.update(dt);
      this.engine.updateAtmosphere(dt, this.elapsedSec);
      this.engine.followPlayer(this.playerPos, dt);
      this.engine.render();
      return;
    }

    const clampedDt = Math.min(dt, 0.05);
    this.elapsedSec += clampedDt;

    // Energy regeneration
    this.energy = Math.min(this.maxEnergy, this.energy + clampedDt * 6.5);

    // Shield expiry
    if (this.shieldActive && this.elapsedSec > this.shieldUntilSec) {
      this.shieldActive = false;
      this.shieldRig.setVisible(false);
    }

    // Player 3D movement (WASD / Arrow keys + Gesture Steering)
    const speed = 6.2;
    let moveX = this.gestureMove.x;
    let moveZ = this.gestureMove.z;
    if (this.keysDown.has("a") || this.keysDown.has("arrowleft")) moveX -= 1;
    if (this.keysDown.has("d") || this.keysDown.has("arrowright")) moveX += 1;
    if (this.keysDown.has("w") || this.keysDown.has("arrowup")) moveZ -= 1;
    if (this.keysDown.has("s") || this.keysDown.has("arrowdown")) moveZ += 1;

    const moveMag = Math.hypot(moveX, moveZ);
    const isMoving = moveMag > 0.08;
    if (isMoving) {
      const clampedMag = Math.min(1, moveMag);
      const nx = (moveX / moveMag) * clampedMag;
      const nz = (moveZ / moveMag) * clampedMag;
      this.applyPlayerMovement(nx * speed * clampedDt, nz * speed * clampedDt);
      this.playerFacing = Math.atan2(nx, nz);
    }

    // 3D Jump physics
    if (!this.isGrounded || this.playerPos.y > 0) {
      this.playerVelY -= 22.5 * clampedDt;
      this.playerPos.y += this.playerVelY * clampedDt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVelY = 0;
        this.isGrounded = true;
        soundEngine.playSfx("land");
        this.vfx.spawnBurst(
          new THREE.Vector3(this.playerPos.x, 0.15, this.playerPos.z),
          0x38bdf8,
          10,
          3.2,
          0.32
        );
      }
    }

    this.playerRig.group.position.copy(this.playerPos);
    this.playerRig.group.rotation.y = this.lerpAngle(
      this.playerRig.group.rotation.y,
      this.playerFacing,
      Math.min(1, clampedDt * 12)
    );
    this.playerRig.update(clampedDt, this.elapsedSec, isMoving && this.isGrounded);

    this.shieldRig.group.position.copy(this.playerPos);
    this.shieldRig.update(clampedDt, this.elapsedSec);

    // Overhead player label
    const headPos = this.playerRig.getHeadWorldPos();
    this.engine.setOverheadLabel("player", headPos, "Arcane Mage", "#22d3ee");

    // Stall detection for AdaptiveEngine
    const stallThreshold = this.accessibility?.extendedTiming ? 22 : 16;
    if (
      this.elapsedSec - this.lastProgressSec > stallThreshold &&
      this.stallNotifiedCount < 3
    ) {
      this.lastProgressSec = this.elapsedSec;
      this.stallNotifiedCount += 1;
      this.bridge?.onPuzzleStall(this.levelNumber, this.getStallHint());
    }

    this.onUpdate(clampedDt, this.elapsedSec);
    this.vfx.update(clampedDt);
    this.engine.updateAtmosphere(clampedDt, this.elapsedSec);
    this.engine.followPlayer(this.playerPos, clampedDt);
    this.engine.render();
  }

  protected applyPlayerMovement(dx: number, dz: number) {
    this.playerPos.x = THREE.MathUtils.clamp(
      this.playerPos.x + dx,
      this.arenaBounds.minX,
      this.arenaBounds.maxX
    );
    this.playerPos.z = THREE.MathUtils.clamp(
      this.playerPos.z + dz,
      this.arenaBounds.minZ,
      this.arenaBounds.maxZ
    );
  }

  protected lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  protected scheduleLater(delayMs: number, fn: () => void) {
    const id = window.setTimeout(() => {
      if (!this.levelFinished) fn();
    }, delayMs);
    this.scheduledTimers.push(id);
  }

  protected addScore(points: number) {
    this.combo += 1;
    const bonus = Math.min(50, (this.combo - 1) * 10);
    this.score += points + bonus;
    this.lastProgressSec = this.elapsedSec;
  }

  protected damagePlayer(amount: number, sourceLabel: string) {
    if (this.shieldActive) {
      this.addScore(40);
      this.energy = Math.min(this.maxEnergy, this.energy + 12);
      soundEngine.playSfx("parry");
      this.emitCaption("sound", `[PARRIED] Shield deflected ${sourceLabel}!`, "center");
      this.vfx.spawnShockwaveRing(this.playerPos, 0x22d3ee, 3.4, 0.35);
      this.vfx.spawnBurst(
        new THREE.Vector3(this.playerPos.x, 1.1, this.playerPos.z),
        0x22d3ee,
        18,
        4.5,
        0.45
      );
      this.emitHud();
      return;
    }

    this.combo = 0;
    this.health = Math.max(0, this.health - amount);
    this.playerRig.setPose("hit", 0.35);
    soundEngine.playSfx("hit");
    this.engine.triggerShake(0.42);
    this.vfx.spawnBurst(
      new THREE.Vector3(this.playerPos.x, 1.0, this.playerPos.z),
      0xf43f5e,
      20,
      4.5,
      0.45
    );
    this.emitCaption("danger", `[HIT] ${sourceLabel} (-${amount} HP)`, "center");

    if (this.health <= 0 && !this.levelFinished) {
      this.levelFinished = true;
      this.playerRig.setPose("defeat", 2.0);
      soundEngine.playSfx("gameover");
      this.bridge?.onGameOver(this.score);
    }
    this.emitHud();
  }

  protected completeObjective(id: string) {
    const obj = this.objectives.find((o) => o.id === id);
    if (obj && !obj.completed) {
      obj.completed = true;
      this.lastProgressSec = this.elapsedSec;
      this.emitHud();
    }
  }

  protected markProgress() {
    this.lastProgressSec = this.elapsedSec;
  }

  protected finishLevel() {
    if (this.levelFinished) return;
    this.levelFinished = true;
    const durationSec = Math.max(1, Math.round(this.elapsedSec));
    const stars = this.health >= 80 && this.score >= 900 ? 3 : this.score >= 550 ? 2 : 1;
    soundEngine.playSfx("victory");
    this.emitCaption("dialogue", "Trial Complete! Sigil awakened!", "center");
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
      elapsedSec: Math.max(0, Math.round(this.elapsedSec)),
      objectives: this.objectives.map((o) => ({ ...o })),
      shieldActive: this.shieldActive,
      lastSpell: this.lastSpell,
    });
  }

  /**
   * Builds a stylized 3D floating stone platform with glowing rune border.
   */
  protected buildStoneIsland(
    radiusX: number,
    radiusZ: number,
    topColor: number,
    rimColor: number,
    underColor = 0x0f172a
  ) {
    const islandGroup = new THREE.Group();

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 0.88, 0.7, 36),
      new THREE.MeshStandardMaterial({
        color: topColor,
        roughness: 0.78,
        metalness: 0.18,
      })
    );
    deck.scale.set(radiusX, 1, radiusZ);
    deck.position.y = -0.35;
    deck.receiveShadow = true;
    islandGroup.add(deck);

    const underRock = new THREE.Mesh(
      new THREE.ConeGeometry(0.88, 3.2, 12),
      new THREE.MeshStandardMaterial({
        color: underColor,
        roughness: 0.9,
        metalness: 0.12,
      })
    );
    underRock.scale.set(radiusX * 0.95, 1, radiusZ * 0.95);
    underRock.rotation.x = Math.PI;
    underRock.position.y = -2.3;
    islandGroup.add(underRock);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.015, 8, 64),
      new THREE.MeshBasicMaterial({
        color: rimColor,
        transparent: true,
        opacity: 0.75,
      })
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(radiusX * 0.98, radiusZ * 0.98, 1);
    rim.position.y = 0.03;
    islandGroup.add(rim);

    this.engine.scene.add(islandGroup);
    return islandGroup;
  }

  public destroy() {
    this.scheduledTimers.forEach((id) => window.clearTimeout(id));
    this.scheduledTimers = [];
    window.removeEventListener("keydown", this.keyDownHandler);
    window.removeEventListener("keyup", this.keyUpHandler);
    window.removeEventListener("blur", this.blurHandler);
    this.engine.setBossHud(null);
    this.engine.setBannerText(null);
    this.engine.setSequenceText(null);
  }
}
