import { BgmTheme, soundEngine } from "../audio/SoundEngine";
import { GameBridge } from "../game/scenes/BaseLevelScene";
import { BaseLevel3D } from "../game3d/BaseLevel3D";
import { Level1Spark3D } from "../game3d/Level1Spark3D";
import { Level2Forest3D } from "../game3d/Level2Forest3D";
import { Level3Arena3D } from "../game3d/Level3Arena3D";
import { Level4Portal3D } from "../game3d/Level4Portal3D";
import { ThreeEngine } from "../game3d/ThreeEngine";
import { AccessibilitySettings, GameActionId } from "../types";

type Level3DCtor = new (
  engine: ThreeEngine,
  bridge: GameBridge,
  accessibility: AccessibilitySettings
) => BaseLevel3D;

const LEVEL_3D_MAP: Record<number, Level3DCtor> = {
  1: Level1Spark3D,
  2: Level2Forest3D,
  3: Level3Arena3D,
  4: Level4Portal3D,
};

const LEVEL_BGM_MAP: Record<number, BgmTheme> = {
  1: "sanctuary",
  2: "forest",
  3: "arena",
  4: "portal",
};

export class SignverseGameController {
  private parentElement: HTMLElement;
  private levelNumber: number;
  private bridge: GameBridge;
  private accessibility: AccessibilitySettings;

  private engine: ThreeEngine;
  private level: BaseLevel3D;
  private rafId: number | null = null;
  private lastTimeMs = 0;
  private paused = false;
  private destroyed = false;

  constructor(
    parentElement: HTMLElement,
    levelNumber: number,
    bridge: GameBridge,
    accessibility: AccessibilitySettings
  ) {
    this.parentElement = parentElement;
    this.levelNumber = levelNumber;
    this.bridge = bridge;
    this.accessibility = accessibility;

    this.engine = new ThreeEngine(this.parentElement, this.accessibility);
    this.level = this.createLevel();
    this.level.init();
    soundEngine.startBgm(LEVEL_BGM_MAP[this.levelNumber] ?? "sanctuary");

    this.lastTimeMs = performance.now();
    this.startLoop();
  }

  private createLevel(): BaseLevel3D {
    const LevelClass = LEVEL_3D_MAP[this.levelNumber] ?? Level1Spark3D;
    return new LevelClass(this.engine, this.bridge, this.accessibility);
  }

  private startLoop() {
    const tick = (nowMs: number) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastTimeMs) / 1000));
      this.lastTimeMs = nowMs;

      if (!this.paused) {
        this.level.update(dt);
      } else {
        this.engine.render();
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public triggerAction(action: GameActionId) {
    if (!this.paused && !this.destroyed) {
      this.level.triggerAction(action);
    }
  }

  public setGestureMovement(move: { x: number; z: number; jump?: boolean }) {
    if (!this.paused && !this.destroyed) {
      this.level.setGestureMovement(move);
    }
  }

  public triggerJump() {
    if (!this.paused && !this.destroyed) {
      this.level.triggerJump();
    }
  }

  public updateAccessibility(settings: AccessibilitySettings) {
    this.accessibility = settings;
    this.level.updateAccessibility(settings);
  }

  public pause() {
    this.paused = true;
    soundEngine.pauseBgm();
  }

  public resume() {
    this.paused = false;
    this.lastTimeMs = performance.now();
    soundEngine.resumeBgm();
  }

  public restart() {
    if (this.destroyed) return;
    this.level.destroy();
    this.engine.dispose();

    this.engine = new ThreeEngine(this.parentElement, this.accessibility);
    this.level = this.createLevel();
    this.level.init();
    soundEngine.startBgm(LEVEL_BGM_MAP[this.levelNumber] ?? "sanctuary");
    this.paused = false;
    this.lastTimeMs = performance.now();
  }

  public destroy() {
    this.destroyed = true;
    soundEngine.stopBgm();
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.level.destroy();
    this.engine.dispose();
  }
}
