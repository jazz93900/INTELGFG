import * as THREE from "three";
import { soundEngine } from "../audio/SoundEngine";
import { BaseLevel3D } from "./BaseLevel3D";
import { CharacterRig3D } from "./CharacterRig3D";
import { PortalRig } from "./ElementalVFX3D";

interface Projectile3D {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  kind: "orb" | "ember";
  age: number;
}

interface CrystalTarget {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  destroyed: boolean;
}

interface RuneTarget {
  group: THREE.Group;
  crown: THREE.Mesh;
  halo: THREE.Mesh;
  light: THREE.PointLight;
  pos: THREE.Vector3;
  lit: boolean;
}

export class Level1Spark3D extends BaseLevel3D {
  public readonly levelNumber = 1;
  public readonly levelTitle = "The First Spark";

  private stage = 1; // 1=shield orbs, 2=shatter crystals, 3=ignite runes, 4=open portal
  private orbsBlocked = 0;
  private crystalsDestroyed = 0;
  private runesLit = 0;

  private mentorNpc!: CharacterRig3D;
  private portalRig!: PortalRig;
  private projectiles: Projectile3D[] = [];
  private crystals: CrystalTarget[] = [];
  private runes: RuneTarget[] = [];
  private floatingRocks: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  private orbCooldown = 1.4;

  protected onInit(): void {
    this.stage = 1;
    this.orbsBlocked = 0;
    this.crystalsDestroyed = 0;
    this.runesLit = 0;
    this.projectiles = [];
    this.crystals = [];
    this.runes = [];
    this.floatingRocks = [];
    this.orbCooldown = 1.4;

    this.playerPos.set(-6.5, 0, 0);
    this.playerFacing = Math.PI / 2;

    this.engine.buildAtmosphere({
      skyColor: 0x060b21,
      fogColor: 0x090e26,
      fogDensity: 0.018,
      ambientColor: 0x6366f1,
      keyLightColor: 0xe0f2fe,
      rimLightColor: 0x22d3ee,
      moteColor: 0x38bdf8,
    });

    // Sanctuary Island + inner arcane ring
    this.buildStoneIsland(11.8, 6.8, 0x16214d, 0x22d3ee, 0x0b1029);

    const innerCircle = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.05, 48),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    innerCircle.rotation.x = -Math.PI / 2;
    innerCircle.position.y = 0.04;
    this.engine.scene.add(innerCircle);

    // Background floating sanctuary stones
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = 14 + (i % 3) * 2.5;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.55 + (i % 3) * 0.28, 0),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: i % 2 === 0 ? 0x0e7490 : 0x581c87,
          emissiveIntensity: 0.35,
          roughness: 0.7,
        })
      );
      const baseY = 0.8 + (i % 4) * 0.85;
      rock.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * (dist * 0.62));
      this.engine.scene.add(rock);
      this.floatingRocks.push({ mesh: rock, baseY, phase: i * 0.9 });
    }

    // Friendly Mentor NPC: Elder Lyra
    this.mentorNpc = new CharacterRig3D({
      archetype: "mentor_spirit",
      primaryColor: 0x312e81,
      accentColor: 0xfde68a,
      scale: 1.05,
    });
    this.mentorNpc.group.position.set(-1.5, 0, -4.4);
    this.engine.scene.add(this.mentorNpc.group);

    // Sanctuary Portal on East side
    this.portalRig = this.vfx.createPortalRig(
      new THREE.Vector3(8.5, 0, 0),
      0x22d3ee,
      0xa855f7,
      1.05
    );
    this.portalRig.setActive(false);

    this.objectives = [
      { id: "shield", label: "Block 2 Spark Orbs with Arcane Shield (0/2)", completed: false },
      { id: "attack", label: "Shatter 2 Resonance Crystals with Ember Bolt (0/2)", completed: false },
      { id: "special", label: "Awaken 2 Resonance Runes with Astral Pulse (0/2)", completed: false },
      { id: "portal", label: "Invoke the Sanctuary Portal", completed: false },
    ];

    this.engine.setBannerText(
      "ELDER LYRA — TRIAL 1/4: Raise your Arcane Shield (Open Palm / Space) to block 2 Spark Orbs!"
    );
    this.emitCaption(
      "dialogue",
      "Elder Lyra: Welcome, Initiate! Raise your Arcane Shield before the glowing Spark Orbs reach you.",
      "center"
    );
    this.expectedActionPrompt = { action: "shield", sinceSec: 0 };
  }

  private spawnTrainingOrb() {
    const orbMesh = this.vfx.createProjectileMesh("void");
    const spawnZ = THREE.MathUtils.clamp(this.playerPos.z + (Math.random() - 0.5) * 1.4, -4.2, 4.2);
    orbMesh.position.set(9.2, 1.05, spawnZ);
    this.engine.scene.add(orbMesh);

    const dir = new THREE.Vector3(
      this.playerPos.x - 9.2,
      0,
      this.playerPos.z - spawnZ
    ).normalize();

    this.projectiles.push({
      mesh: orbMesh,
      vel: dir.multiplyScalar(5.8),
      kind: "orb",
      age: 0,
    });

    this.mentorNpc.setPose("cast", 0.45);
    this.emitThreat("right", "SPARK ORB INCOMING (RAISE SHIELD)");
    this.emitCaption("sound", "[SPARK CHIME] Energy orb approaching from the East!", "right");
  }

  private advanceToStage2() {
    this.stage = 2;
    this.orbCooldown = 999;
    this.engine.setBannerText(
      "ELDER LYRA — TRIAL 2/4: Face the Cyan Crystals and cast Ember Bolt (Closed Fist / J)!"
    );
    this.emitCaption(
      "dialogue",
      "Elder Lyra: Well blocked! Now unleash Ember Bolts (Closed Fist / J) to shatter the Crystals.",
      "right"
    );
    this.mentorNpc.setPose("cast", 0.6);
    this.expectedActionPrompt = { action: "attack", sinceSec: this.elapsedSec };

    const positions = [
      new THREE.Vector3(4.6, 0, -2.3),
      new THREE.Vector3(5.2, 0, 2.3),
    ];
    positions.forEach((pos) => {
      const mesh = this.vfx.createCrystalMesh(0x22d3ee);
      mesh.position.copy(pos);
      this.engine.scene.add(mesh);
      this.vfx.spawnShockwaveRing(pos, 0x22d3ee, 2.5, 0.4);
      this.crystals.push({ mesh, pos, destroyed: false });
    });
  }

  private advanceToStage3() {
    this.stage = 3;
    this.engine.setBannerText(
      "ELDER LYRA — TRIAL 3/4: Move near the Purple Rune Pillars and unleash Astral Pulse (Two Fingers / K)!"
    );
    this.emitCaption(
      "dialogue",
      "Elder Lyra: Move close to the purple Rune Pillars and channel Astral Pulse (Two Fingers / K)!",
      "center"
    );
    this.mentorNpc.setPose("cast", 0.6);
    this.expectedActionPrompt = { action: "special", sinceSec: this.elapsedSec };

    const positions = [
      new THREE.Vector3(-1.8, 0, -2.6),
      new THREE.Vector3(2.8, 0, 2.6),
    ];
    positions.forEach((pos) => {
      const pillar = this.vfx.createRunePillar(0xa855f7, 1.5);
      pillar.group.position.copy(pos);
      this.engine.scene.add(pillar.group);
      this.vfx.spawnShockwaveRing(pos, 0xa855f7, 2.6, 0.4);
      this.runes.push({
        ...pillar,
        pos,
        lit: false,
      });
    });
  }

  private advanceToStage4() {
    this.stage = 4;
    this.portalRig.setActive(true);
    this.engine.setBannerText(
      "ELDER LYRA — TRIAL 4/4: Trace a Circle (or press L) to awaken the Sanctuary Portal!"
    );
    this.emitCaption(
      "dialogue",
      "Elder Lyra: The final seal awaits! Perform a Circular Sweep (or press L) to open the Portal!",
      "right"
    );
    this.mentorNpc.setPose("cast", 0.8);
    this.expectedActionPrompt = { action: "portal", sinceSec: this.elapsedSec };
  }

  protected onShieldActivated(): void {}

  protected onAttackCast(): void {
    const boltMesh = this.vfx.createProjectileMesh("ember");
    const spawnPos = new THREE.Vector3(
      this.playerPos.x + Math.sin(this.playerFacing) * 0.9,
      1.1,
      this.playerPos.z + Math.cos(this.playerFacing) * 0.9
    );
    boltMesh.position.copy(spawnPos);
    this.engine.scene.add(boltMesh);

    // Gentle aim-assist toward nearest active crystal if within wide forward arc
    let aimDir = new THREE.Vector3(
      Math.sin(this.playerFacing),
      0,
      Math.cos(this.playerFacing)
    ).normalize();

    const activeCrystals = this.crystals.filter((c) => !c.destroyed);
    if (activeCrystals.length > 0) {
      let best: CrystalTarget | null = null;
      let bestDist = Infinity;
      for (const c of activeCrystals) {
        const d = spawnPos.distanceTo(c.pos);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      if (best) {
        const toTarget = new THREE.Vector3(
          best.pos.x - spawnPos.x,
          0,
          best.pos.z - spawnPos.z
        ).normalize();
        if (aimDir.dot(toTarget) > 0.2 || bestDist < 7.5) {
          aimDir = toTarget;
          this.playerFacing = Math.atan2(toTarget.x, toTarget.z);
        }
      }
    }

    this.projectiles.push({
      mesh: boltMesh,
      vel: aimDir.multiplyScalar(14.5),
      kind: "ember",
      age: 0,
    });
  }

  protected onSpecialCast(): void {
    if (this.stage !== 3) return;
    const maxRange = this.accessibility?.simplifiedMode ? 12 : 4.2;
    for (const rune of this.runes) {
      if (rune.lit) continue;
      const dist = this.playerPos.distanceTo(rune.pos);
      if (dist <= maxRange) {
        rune.lit = true;
        const mat = rune.crown.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0x22d3ee);
        mat.emissive.setHex(0x22d3ee);
        mat.emissiveIntensity = 1.4;
        rune.light.color.setHex(0x22d3ee);
        rune.light.intensity = 3.2;
        this.vfx.spawnShockwaveRing(rune.pos, 0x22d3ee, 4.0, 0.5);
        this.vfx.spawnBurst(
          new THREE.Vector3(rune.pos.x, 1.8, rune.pos.z),
          0x22d3ee,
          24,
          5.2,
          0.6
        );
        this.runesLit += 1;
        this.addScore(180);
        soundEngine.playSfx("crystal");
      }
    }
    this.objectives[2].label = `Awaken 2 Resonance Runes with Astral Pulse (${this.runesLit}/2)`;
    if (this.runesLit >= 2) {
      this.completeObjective("special");
      this.advanceToStage4();
    }
    this.emitHud();
  }

  protected onPortalCast(): void {
    if (this.stage !== 4) return;
    this.completeObjective("portal");
    this.addScore(350);
    const portalPos = this.portalRig.group.position;
    this.vfx.spawnShockwaveRing(portalPos, 0xfde68a, 7.0, 0.7);
    this.vfx.spawnBurst(
      new THREE.Vector3(portalPos.x, 1.8, portalPos.z),
      0xfde68a,
      40,
      7.0,
      0.8
    );
    this.engine.triggerShake(0.35);
    this.scheduleLater(600, () => this.finishLevel());
  }

  protected getStallHint(): string {
    if (this.stage === 1) {
      return "Hold Open Palm (or press Space / 1) right before the glowing Spark Orb reaches you.";
    }
    if (this.stage === 2) {
      return "Use Closed Fist (or press J / 2) to shoot Ember Bolts at the two cyan Resonance Crystals.";
    }
    if (this.stage === 3) {
      return "Walk close to the purple Rune Pillars (WASD / Arrows) and show Two Fingers (or press K / 3).";
    }
    return "Trace a full circle in the air with your hand (or press L / 4) to awaken the Sanctuary Portal!";
  }

  protected onUpdate(dt: number, elapsed: number): void {
    // Rotate mentor smoothly toward player
    const toPlayerAngle = Math.atan2(
      this.playerPos.x - this.mentorNpc.group.position.x,
      this.playerPos.z - this.mentorNpc.group.position.z
    );
    this.mentorNpc.group.rotation.y = this.lerpAngle(
      this.mentorNpc.group.rotation.y,
      toPlayerAngle,
      dt * 4
    );
    this.mentorNpc.update(dt, elapsed, false);
    this.engine.setOverheadLabel(
      "mentor",
      this.mentorNpc.getHeadWorldPos(),
      "Elder Lyra (Guide)",
      "#fde68a"
    );

    // Floating background rocks
    this.floatingRocks.forEach((r) => {
      r.mesh.position.y = r.baseY + Math.sin(elapsed * 1.3 + r.phase) * 0.45;
      r.mesh.rotation.y += dt * 0.35;
    });

    // Portal & crystals animation
    this.portalRig.update(dt, elapsed);
    this.engine.setOverheadLabel(
      "portal",
      new THREE.Vector3(
        this.portalRig.group.position.x,
        3.9,
        this.portalRig.group.position.z
      ),
      this.stage === 4 ? "Sanctuary Portal (Ready!)" : "Sanctuary Portal",
      this.stage === 4 ? "#fde68a" : "#94a3b8"
    );

    this.crystals.forEach((c, idx) => {
      if (c.destroyed) return;
      c.mesh.rotation.y += dt * 1.5;
      c.mesh.position.y = Math.sin(elapsed * 2.5 + idx) * 0.14;
    });

    this.runes.forEach((r, idx) => {
      r.crown.rotation.y += dt * (r.lit ? 3.2 : 1.0);
      r.crown.position.y = 2.35 + Math.sin(elapsed * 2.8 + idx) * 0.12;
      r.halo.rotation.z += dt * (r.lit ? 2.4 : 0.7);
    });

    // Stage 1 orb spawner
    if (this.stage === 1) {
      this.orbCooldown -= dt;
      if (this.orbCooldown <= 0) {
        this.spawnTrainingOrb();
        this.orbCooldown = this.accessibility?.extendedTiming ? 3.8 : 2.7;
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += dt * 5;
      p.mesh.rotation.x += dt * 3;

      let remove = p.age > 3.5 || Math.abs(p.mesh.position.x) > 13 || Math.abs(p.mesh.position.z) > 8;

      if (!remove && p.kind === "orb") {
        const dist = Math.hypot(
          p.mesh.position.x - this.playerPos.x,
          p.mesh.position.z - this.playerPos.z
        );
        if (dist < 1.35) {
          remove = true;
          if (this.shieldActive) {
            this.orbsBlocked += 1;
            this.addScore(150);
            soundEngine.playSfx("parry");
            this.vfx.spawnShockwaveRing(this.playerPos, 0x22d3ee, 3.6, 0.42);
            this.vfx.spawnBurst(p.mesh.position, 0x22d3ee, 22, 5.2, 0.55);
            this.emitCaption("spell", `Spark Orb deflected! (${this.orbsBlocked}/2)`, "center");
            this.objectives[0].label = `Block 2 Spark Orbs with Arcane Shield (${this.orbsBlocked}/2)`;
            if (this.orbsBlocked >= 2) {
              this.completeObjective("shield");
              this.advanceToStage2();
            }
          } else {
            this.damagePlayer(10, "Training Spark Orb");
          }
          this.emitHud();
        }
      } else if (!remove && p.kind === "ember") {
        for (const c of this.crystals) {
          if (c.destroyed) continue;
          const dist = Math.hypot(
            p.mesh.position.x - c.pos.x,
            p.mesh.position.z - c.pos.z
          );
          if (dist < 1.15) {
            remove = true;
            c.destroyed = true;
            this.engine.scene.remove(c.mesh);
            this.vfx.spawnShockwaveRing(c.pos, 0xf59e0b, 3.8, 0.45);
            this.vfx.spawnBurst(
              new THREE.Vector3(c.pos.x, 1.0, c.pos.z),
              0x22d3ee,
              30,
              6.0,
              0.65
            );
            this.engine.triggerShake(0.28);
            this.crystalsDestroyed += 1;
            this.addScore(180);
            soundEngine.playSfx("crystal");
            this.objectives[1].label = `Shatter 2 Resonance Crystals with Ember Bolt (${this.crystalsDestroyed}/2)`;
            this.emitCaption(
              "sound",
              `[CRYSTAL SHATTER] Resonance Crystal destroyed (${this.crystalsDestroyed}/2)`,
              "right"
            );
            if (this.crystalsDestroyed >= 2) {
              this.completeObjective("attack");
              this.advanceToStage3();
            }
            this.emitHud();
            break;
          }
        }
      }

      if (remove) {
        this.engine.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }
}
