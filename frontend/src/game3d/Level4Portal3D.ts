import * as THREE from "three";
import { soundEngine } from "../audio/SoundEngine";
import { ACTION_LABELS, GameActionId } from "../types";
import { BaseLevel3D } from "./BaseLevel3D";
import { CharacterRig3D } from "./CharacterRig3D";
import { PortalRig } from "./ElementalVFX3D";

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

interface ElementalPillar {
  action: GameActionId | "ambient";
  label: string;
  baseColor: number;
  group: THREE.Group;
  crown: THREE.Mesh;
  halo: THREE.Mesh;
  light: THREE.PointLight;
  pos: THREE.Vector3;
  flashUntil: number;
}

interface VoidSurge {
  rig: CharacterRig3D;
  vel: THREE.Vector3;
  age: number;
}

export class Level4Portal3D extends BaseLevel3D {
  public readonly levelNumber = 4;
  public readonly levelTitle = "The Ancient Portal";

  private mentorNpc!: CharacterRig3D;
  private grandPortal!: PortalRig;
  private pillars: ElementalPillar[] = [];
  private voidSurges: VoidSurge[] = [];
  private bolts: Array<{ mesh: THREE.Group; vel: THREE.Vector3; age: number }> = [];

  private waveIdx = 0;
  private stepIdx = 0;
  private demonstrating = false;
  private portalAwakened = false;
  private voidCooldown = 3.6;

  protected onInit(): void {
    this.pillars = [];
    this.voidSurges = [];
    this.bolts = [];
    this.waveIdx = 0;
    this.stepIdx = 0;
    this.demonstrating = false;
    this.portalAwakened = false;
    this.voidCooldown = 3.6;

    this.playerPos.set(0, 0, 3.2);
    this.playerFacing = Math.PI; // Facing -Z toward the Grand Portal

    this.engine.buildAtmosphere({
      skyColor: 0x09071f,
      fogColor: 0x0e0a2e,
      fogDensity: 0.017,
      ambientColor: 0x818cf8,
      keyLightColor: 0xfef3c7,
      rimLightColor: 0x22d3ee,
      moteColor: 0xfde68a,
    });

    // Astral Summit Island
    this.buildStoneIsland(12.2, 6.8, 0x161238, 0xfde68a, 0x070517);

    // Harmonic Convergence Floor Ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.45, 64),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    this.engine.scene.add(ring);

    // Grand Portal at North Center
    this.grandPortal = this.vfx.createPortalRig(
      new THREE.Vector3(0, 0, -2.5),
      0xfde68a,
      0x22d3ee,
      1.35
    );
    this.grandPortal.setActive(false);

    // Friendly Archmage Mentor NPC: Master Solis
    this.mentorNpc = new CharacterRig3D({
      archetype: "mentor_spirit",
      primaryColor: 0x4338ca,
      accentColor: 0xfde68a,
      scale: 1.0,
    });
    this.mentorNpc.group.position.set(-7.6, 0, -2.8);
    this.engine.scene.add(this.mentorNpc.group);

    // 5 Elemental Rune Pillars around the summit (3 interactive spell pillars + 2 harmonic anchors)
    const specs: Array<{
      action: GameActionId | "ambient";
      label: string;
      color: number;
      pos: THREE.Vector3;
    }> = [
      { action: "attack", label: "Ember Pillar (J)", color: 0xf59e0b, pos: new THREE.Vector3(-4.8, 0, -0.4) },
      { action: "shield", label: "Shield Pillar (Space)", color: 0x22d3ee, pos: new THREE.Vector3(0, 0, -4.6) },
      { action: "special", label: "Astral Pillar (K)", color: 0xa855f7, pos: new THREE.Vector3(4.8, 0, -0.4) },
      { action: "ambient", label: "Verdant Anchor", color: 0x34d399, pos: new THREE.Vector3(-7.4, 0, 2.5) },
      { action: "ambient", label: "Aether Anchor", color: 0xfde68a, pos: new THREE.Vector3(7.4, 0, 2.5) },
    ];

    specs.forEach((sp) => {
      const p = this.vfx.createRunePillar(sp.color, 1.75);
      p.group.position.copy(sp.pos);
      this.engine.scene.add(p.group);
      this.pillars.push({
        ...p,
        action: sp.action,
        label: sp.label,
        baseColor: sp.color,
        pos: sp.pos,
        flashUntil: 0,
      });
    });

    this.objectives = [
      { id: "wave1", label: "Complete Harmonic Seal I (3 runes)", completed: false },
      { id: "wave2", label: "Complete Harmonic Seal II (4 runes)", completed: false },
      { id: "portal", label: "Awaken the Grand Portal (Circular Sweep)", completed: false },
    ];

    this.engine.setBannerText("MASTER SOLIS: Watch the glowing Elemental Pillars and repeat their sequence!");
    this.emitCaption(
      "dialogue",
      "Master Solis: Observe the Elemental Pillar sequence, then cast matching spells! Block Void Surges with Shield.",
      "center"
    );

    this.scheduleLater(900, () => this.playWaveDemonstration());
  }

  private playWaveDemonstration() {
    if (this.levelFinished || this.portalAwakened) return;
    const wave = WAVES[this.waveIdx];
    if (!wave) return;

    this.demonstrating = true;
    this.stepIdx = 0;
    this.engine.setBannerText(`WATCH SEQUENCE — ${wave.title}`);
    this.engine.setSequenceText(
      `Pattern: ${wave.steps.map((s) => ACTION_LABELS[s].name).join("  →  ")}`
    );

    const stepGap = this.accessibility?.extendedTiming ? 1050 : 750;
    wave.steps.forEach((act, idx) => {
      this.scheduleLater(idx * stepGap, () => {
        const pillar = this.pillars.find((p) => p.action === act);
        if (pillar) {
          pillar.flashUntil = this.elapsedSec + 0.6;
          this.vfx.spawnShockwaveRing(pillar.pos, pillar.baseColor, 4.2, 0.55);
          this.vfx.spawnBurst(
            new THREE.Vector3(pillar.pos.x, 2.5, pillar.pos.z),
            pillar.baseColor,
            20,
            5.0,
            0.5
          );
          this.mentorNpc.setPose("cast", 0.45);
          soundEngine.playSfx("crystal");
          this.emitCaption("sound", `[PILLAR CHIME] ${ACTION_LABELS[act].name} (${idx + 1}/${wave.steps.length})`, "center");
        }
        if (idx === wave.steps.length - 1) {
          this.scheduleLater(650, () => {
            this.demonstrating = false;
            this.engine.setBannerText(
              `YOUR TURN — ${wave.title}: Cast step 1/${wave.steps.length} (${ACTION_LABELS[wave.steps[0]].name})`
            );
            this.expectedActionPrompt = {
              action: wave.steps[0],
              sinceSec: this.elapsedSec,
            };
          });
        }
      });
    });
  }

  private handleSequenceInput(action: GameActionId) {
    if (this.demonstrating || this.portalAwakened) return;
    const wave = WAVES[this.waveIdx];
    if (!wave) return;

    const expected = wave.steps[this.stepIdx];
    if (action === expected) {
      const pillar = this.pillars.find((p) => p.action === action);
      if (pillar) {
        pillar.flashUntil = this.elapsedSec + 0.55;
        this.vfx.spawnShockwaveRing(pillar.pos, pillar.baseColor, 4.4, 0.5);
      }

      this.addScore(160);
      soundEngine.playSfx("crystal");
      this.stepIdx += 1;
      this.markProgress();

      if (this.stepIdx >= wave.steps.length) {
        this.completeObjective(this.waveIdx === 0 ? "wave1" : "wave2");
        this.emitCaption("spell", `${wave.title} harmonized!`, "center");

        if (this.waveIdx === 0) {
          this.waveIdx = 1;
          this.scheduleLater(1100, () => this.playWaveDemonstration());
        } else {
          this.portalAwakened = true;
          this.grandPortal.setActive(true);
          this.engine.setSequenceText("ALL SEALS HARMONIZED — CAST PORTAL INVOCATION (L)!");
          this.engine.setBannerText(
            "GRAND PORTAL READY: Trace a Circle (or press L) to unite the Five Sigils!"
          );
          this.emitCaption(
            "dialogue",
            "Master Solis: The Grand Portal resonates! Perform Portal Invocation (Circle / L) to complete your journey!",
            "center"
          );
          this.expectedActionPrompt = { action: "portal", sinceSec: this.elapsedSec };
        }
      } else {
        const nextAct = wave.steps[this.stepIdx];
        this.engine.setBannerText(
          `${wave.title}: Cast step ${this.stepIdx + 1}/${wave.steps.length} (${ACTION_LABELS[nextAct].name})`
        );
        this.expectedActionPrompt = { action: nextAct, sinceSec: this.elapsedSec };
      }
      this.emitHud();
    } else {
      this.combo = 0;
      soundEngine.playSfx("hit");
      this.emitCaption(
        "danger",
        `[DISCORD] Expected ${ACTION_LABELS[expected].name}, replaying pattern...`,
        "center"
      );
      this.scheduleLater(850, () => this.playWaveDemonstration());
      this.emitHud();
    }
  }

  private spawnVoidSurge() {
    if (this.portalAwakened || this.levelFinished) return;
    const fromLeft = Math.random() < 0.5;
    const spawnX = fromLeft ? -10.2 : 10.2;
    const spawnZ = THREE.MathUtils.clamp(this.playerPos.z + (Math.random() - 0.5) * 2.2, -3.5, 4.2);

    const rig = new CharacterRig3D({
      archetype: "void_acolyte",
      primaryColor: 0x3b0764,
      accentColor: 0xf43f5e,
      scale: 0.9,
    });
    rig.group.position.set(spawnX, 0, spawnZ);
    this.engine.scene.add(rig.group);

    const dir = new THREE.Vector3(
      this.playerPos.x - spawnX,
      0,
      this.playerPos.z - spawnZ
    ).normalize();

    this.voidSurges.push({
      rig,
      vel: dir.multiplyScalar(3.4),
      age: 0,
    });

    const side = fromLeft ? "left" : "right";
    this.emitThreat(side, "VOID SURGE APPROACHING");
    this.emitCaption("sound", `[VOID SURGE] Approaching from the ${side.toUpperCase()}!`, side);
  }

  protected onShieldActivated(): void {
    this.handleSequenceInput("shield");
  }

  protected onAttackCast(): void {
    // Also shoot an Ember Bolt toward nearest Void Surge if one exists
    const bolt = this.vfx.createProjectileMesh("ember");
    const spawnPos = new THREE.Vector3(
      this.playerPos.x + Math.sin(this.playerFacing) * 0.85,
      1.1,
      this.playerPos.z + Math.cos(this.playerFacing) * 0.85
    );
    bolt.position.copy(spawnPos);
    this.engine.scene.add(bolt);

    let dir = new THREE.Vector3(Math.sin(this.playerFacing), 0, Math.cos(this.playerFacing)).normalize();
    if (this.voidSurges.length > 0) {
      let nearest = this.voidSurges[0];
      let bestDist = Infinity;
      for (const vs of this.voidSurges) {
        const d = spawnPos.distanceTo(vs.rig.group.position);
        if (d < bestDist) {
          bestDist = d;
          nearest = vs;
        }
      }
      dir = new THREE.Vector3(
        nearest.rig.group.position.x - spawnPos.x,
        0,
        nearest.rig.group.position.z - spawnPos.z
      ).normalize();
    }

    this.bolts.push({ mesh: bolt, vel: dir.multiplyScalar(14), age: 0 });
    this.handleSequenceInput("attack");
  }

  protected onSpecialCast(): void {
    // Dispel any nearby Void Surges
    for (let i = this.voidSurges.length - 1; i >= 0; i--) {
      const vs = this.voidSurges[i];
      if (vs.rig.group.position.distanceTo(this.playerPos) < 5.5) {
        this.vfx.spawnBurst(
          new THREE.Vector3(vs.rig.group.position.x, 1.2, vs.rig.group.position.z),
          0xa855f7,
          20,
          5.0,
          0.5
        );
        this.engine.removeOverheadLabel(`void-${i}`);
        this.engine.scene.remove(vs.rig.group);
        this.voidSurges.splice(i, 1);
      }
    }
    this.handleSequenceInput("special");
  }

  protected onPortalCast(): void {
    if (!this.portalAwakened) {
      this.emitCaption(
        "sound",
        "[GRAND PORTAL DORMANT] Complete both Harmonic Seal sequences first.",
        "center"
      );
      return;
    }
    this.completeObjective("portal");
    this.addScore(550);
    const p = this.grandPortal.group.position;
    this.vfx.spawnShockwaveRing(p, 0xfde68a, 8.5, 0.85);
    this.vfx.spawnBurst(new THREE.Vector3(p.x, 2.2, p.z), 0xfde68a, 50, 8.0, 0.95);
    this.engine.triggerShake(0.45);
    this.scheduleLater(750, () => this.finishLevel());
  }

  protected getStallHint(): string {
    if (!this.portalAwakened) {
      const wave = WAVES[this.waveIdx];
      const expected = wave?.steps[this.stepIdx] ?? "attack";
      return `Match the pillar pattern: next spell is ${ACTION_LABELS[expected].name} (Space=Shield, J=Ember Bolt, K=Astral Pulse).`;
    }
    return "Trace a full Circle in the air (or press L) to awaken the Grand Portal and claim the Sigil of Astral Harmony!";
  }

  protected onUpdate(dt: number, elapsed: number): void {
    const mentorAng = Math.atan2(
      this.playerPos.x - this.mentorNpc.group.position.x,
      this.playerPos.z - this.mentorNpc.group.position.z
    );
    this.mentorNpc.group.rotation.y = this.lerpAngle(this.mentorNpc.group.rotation.y, mentorAng, dt * 4);
    this.mentorNpc.update(dt, elapsed, false);
    this.engine.setOverheadLabel(
      "mentor",
      this.mentorNpc.getHeadWorldPos(),
      "Master Solis (Archmage)",
      "#fde68a"
    );

    this.grandPortal.update(dt, elapsed);
    this.engine.setOverheadLabel(
      "grand-portal",
      new THREE.Vector3(0, 4.7, -2.5),
      this.portalAwakened ? "Grand Portal (Invoke with L!)" : "Grand Portal",
      this.portalAwakened ? "#fde68a" : "#cbd5e1"
    );

    // Update pillars
    this.pillars.forEach((p, idx) => {
      const flashing = elapsed < p.flashUntil;
      const mat = p.crown.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = flashing ? 2.2 : 0.65;
      p.light.intensity = flashing ? 4.2 : 1.3;
      p.crown.rotation.y += dt * (flashing ? 5.0 : 1.3);
      p.crown.position.y = 2.6 + Math.sin(elapsed * 2.4 + idx) * 0.12;
      p.halo.rotation.z += dt * (flashing ? 3.5 : 0.8);

      if (p.action !== "ambient") {
        this.engine.setOverheadLabel(
          `pillar-${idx}`,
          new THREE.Vector3(p.pos.x, 3.3, p.pos.z),
          p.label,
          flashing ? "#ffffff" : "#cbd5e1"
        );
      }
    });

    // Void Surge spawner
    this.voidCooldown -= dt;
    if (this.voidCooldown <= 0 && !this.portalAwakened) {
      this.spawnVoidSurge();
      this.voidCooldown = this.accessibility?.extendedTiming ? 6.2 : 4.5;
    }

    // Update Void Surges
    for (let i = this.voidSurges.length - 1; i >= 0; i--) {
      const vs = this.voidSurges[i];
      vs.age += dt;
      vs.rig.group.position.addScaledVector(vs.vel, dt);
      vs.rig.group.rotation.y += dt * 2.4;
      vs.rig.update(dt, elapsed, true);

      const dist = Math.hypot(
        vs.rig.group.position.x - this.playerPos.x,
        vs.rig.group.position.z - this.playerPos.z
      );

      let remove = vs.age > 7 || Math.abs(vs.rig.group.position.x) > 12.5;
      if (dist < 1.35 && (this.shieldActive || this.playerPos.y < 0.9)) {
        remove = true;
        this.damagePlayer(12, "Void Surge");
      }

      if (remove) {
        this.engine.scene.remove(vs.rig.group);
        this.voidSurges.splice(i, 1);
      }
    }

    // Update player bolts vs Void Surges
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.y += dt * 5;
      let remove = b.age > 2.2 || Math.abs(b.mesh.position.x) > 13 || Math.abs(b.mesh.position.z) > 8;

      if (!remove) {
        for (let j = this.voidSurges.length - 1; j >= 0; j--) {
          const vs = this.voidSurges[j];
          const d = Math.hypot(
            b.mesh.position.x - vs.rig.group.position.x,
            b.mesh.position.z - vs.rig.group.position.z
          );
          if (d < 1.2) {
            remove = true;
            this.vfx.spawnBurst(
              new THREE.Vector3(vs.rig.group.position.x, 1.2, vs.rig.group.position.z),
              0xf59e0b,
              20,
              5.0,
              0.5
            );
            this.engine.scene.remove(vs.rig.group);
            this.voidSurges.splice(j, 1);
            this.addScore(80);
            break;
          }
        }
      }

      if (remove) {
        this.engine.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }
  }
}
