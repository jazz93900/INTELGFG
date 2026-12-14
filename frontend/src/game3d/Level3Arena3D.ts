import * as THREE from "three";
import { soundEngine } from "../audio/SoundEngine";
import { BaseLevel3D } from "./BaseLevel3D";
import { CharacterRig3D } from "./CharacterRig3D";
import { PortalRig } from "./ElementalVFX3D";

interface ArenaProjectile {
  mesh: THREE.Group;
  vel: THREE.Vector3;
  kind: "ember" | "shadow";
  age: number;
}

export class Level3Arena3D extends BaseLevel3D {
  public readonly levelNumber = 3;
  public readonly levelTitle = "The Shadow Arena";

  private bossRig!: CharacterRig3D;
  private bossPos = new THREE.Vector3(6.4, 0, 0);
  private bossHp = 120;
  private bossMaxHp = 120;
  private bossArmor = 2;
  private bossDefeated = false;
  private parriedCount = 0;

  private portalRig!: PortalRig;
  private projectiles: ArenaProjectile[] = [];
  private braziers: Array<{ flame: THREE.Mesh; light: THREE.PointLight; phase: number }> = [];
  private activeTelegraph: THREE.Group | null = null;
  private attackCooldown = 1.6;
  private telegraphing = false;

  protected onInit(): void {
    this.bossPos.set(6.4, 0, 0);
    this.bossHp = 120;
    this.bossMaxHp = 120;
    this.bossArmor = 2;
    this.bossDefeated = false;
    this.parriedCount = 0;
    this.projectiles = [];
    this.braziers = [];
    this.activeTelegraph = null;
    this.attackCooldown = 1.6;
    this.telegraphing = false;

    this.playerPos.set(-6.2, 0, 0);
    this.playerFacing = Math.PI / 2;

    this.engine.buildAtmosphere({
      skyColor: 0x0e061f,
      fogColor: 0x14082b,
      fogDensity: 0.019,
      ambientColor: 0x9333ea,
      keyLightColor: 0xfde68a,
      rimLightColor: 0xf43f5e,
      moteColor: 0xf97316,
    });

    // Obsidian Colosseum Floor
    this.buildStoneIsland(12.2, 6.8, 0x1b1035, 0xa855f7, 0x0c051c);

    // Glowing Shadow Arena Ring
    const arenaRing = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 4.7, 56),
      new THREE.MeshBasicMaterial({
        color: 0x9333ea,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    arenaRing.rotation.x = -Math.PI / 2;
    arenaRing.position.y = 0.04;
    this.engine.scene.add(arenaRing);

    // 6 Flaming Elemental Braziers around the colosseum rim
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const bx = Math.cos(ang) * 10.6;
      const bz = Math.sin(ang) * 5.6;

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.52, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 })
      );
      pedestal.position.set(bx, 0.55, bz);
      this.engine.scene.add(pedestal);

      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf97316 : 0xc084fc })
      );
      flame.position.set(bx, 1.32, bz);
      this.engine.scene.add(flame);

      const light = new THREE.PointLight(i % 2 === 0 ? 0xf97316 : 0xa855f7, 1.8, 8);
      light.position.set(bx, 1.6, bz);
      this.engine.scene.add(light);

      this.braziers.push({ flame, light, phase: i * 1.1 });
    }

    // Articulated Umbral Warden Boss NPC
    this.bossRig = new CharacterRig3D({
      archetype: "umbral_warden",
      primaryColor: 0x1e1038,
      accentColor: 0xa855f7,
      scale: 1.1,
    });
    this.bossRig.group.position.copy(this.bossPos);
    this.bossRig.setArmorLayerCount(this.bossArmor);
    this.engine.scene.add(this.bossRig.group);

    // Shadow Rift Portal (hidden/dim until boss defeated)
    this.portalRig = this.vfx.createPortalRig(
      new THREE.Vector3(8.5, 0, 0),
      0xf59e0b,
      0xa855f7,
      1.0
    );
    this.portalRig.group.visible = false;
    this.portalRig.setActive(false);

    this.objectives = [
      { id: "parry", label: "Parry 2 Shadow Lances with Arcane Shield (0/2)", completed: false },
      { id: "armor", label: "Break Shadow Armor with Astral Pulse (0/2)", completed: false },
      { id: "defeat", label: "Defeat the Umbral Warden with Ember Bolts", completed: false },
      { id: "portal", label: "Seal the Shadow Rift (Portal Invocation)", completed: false },
    ];

    this.updateBossHud();
    this.engine.setBannerText(
      "UMBRAL WARDEN: Use Astral Pulse (Two Fingers / K) to shatter his 2 Shadow Armor layers, and Shield (Space) to parry!"
    );
    this.emitCaption(
      "dialogue",
      "Umbral Warden: You dare enter my obsidian arena? Watch the red ground telegraphs!",
      "right"
    );
  }

  private updateBossHud() {
    this.engine.setBossHud({
      visible: true,
      name: "Umbral Warden",
      hp: this.bossHp,
      maxHp: this.bossMaxHp,
      armorLayers: this.bossArmor,
      statusText: this.bossDefeated
        ? "DEFEATED — SEAL THE SHADOW RIFT!"
        : this.bossArmor > 0
        ? `SHADOW ARMOR: ${this.bossArmor} LAYER${this.bossArmor > 1 ? "S" : ""} — USE ASTRAL PULSE (K)`
        : "ARMOR SHATTERED — FIRE EMBER BOLTS (J)!",
    });
  }

  private beginBossTelegraph() {
    if (this.bossDefeated || this.levelFinished || this.telegraphing) return;
    this.telegraphing = true;

    const from = this.bossPos.clone();
    const target = this.playerPos.clone();
    const dir = new THREE.Vector3(target.x - from.x, 0, target.z - from.z).normalize();
    const laneEnd = from.clone().addScaledVector(dir, 14);

    if (this.activeTelegraph) {
      this.engine.scene.remove(this.activeTelegraph);
    }
    this.activeTelegraph = this.vfx.createTelegraphLane(from, laneEnd, 0xf43f5e);
    this.bossRig.setPose("telegraph", 0.9);

    const threatDir = this.bossPos.x >= this.playerPos.x ? "right" : "left";
    soundEngine.playSfx("boss_telegraph");
    this.emitThreat(threatDir, "SHADOW LANCE TELEGRAPH — RAISE SHIELD!");
    this.emitCaption("danger", "[BOSS TELEGRAPH] Shadow Lance charging! Raise Arcane Shield!", threatDir);

    const windupMs = this.accessibility?.extendedTiming ? 1350 : 950;
    this.scheduleLater(windupMs, () => {
      if (this.activeTelegraph) {
        this.engine.scene.remove(this.activeTelegraph);
        this.activeTelegraph = null;
      }
      this.telegraphing = false;
      if (this.bossDefeated || this.levelFinished) return;

      const lance = this.vfx.createProjectileMesh("shadow");
      lance.position.set(this.bossPos.x - 0.8, 1.25, this.bossPos.z);
      this.engine.scene.add(lance);
      this.bossRig.setPose("cast", 0.45);
      this.vfx.spawnBurst(lance.position, 0xc084fc, 16, 4.0, 0.4);

      this.projectiles.push({
        mesh: lance,
        vel: dir.multiplyScalar(9.5),
        kind: "shadow",
        age: 0,
      });
    });
  }

  private damageBoss(amount: number, bypassArmor = false) {
    if (this.bossDefeated) return;
    const actual = !bypassArmor && this.bossArmor > 0 ? Math.max(5, Math.round(amount * 0.4)) : amount;
    this.bossHp = Math.max(0, this.bossHp - actual);
    this.bossRig.setPose("hit", 0.32);
    this.vfx.spawnBurst(
      new THREE.Vector3(this.bossPos.x, 1.8, this.bossPos.z),
      bypassArmor ? 0xa855f7 : 0xf59e0b,
      24,
      5.5,
      0.55
    );
    this.engine.triggerShake(0.25);

    if (!bypassArmor && this.bossArmor > 0) {
      this.emitCaption(
        "sound",
        "[ARMOR RESIST] Shadow Armor absorbs part of Ember Bolt! Use Astral Pulse (K)!",
        "right"
      );
    }

    if (this.bossHp <= 0 && !this.bossDefeated) {
      this.bossDefeated = true;
      if (this.activeTelegraph) {
        this.engine.scene.remove(this.activeTelegraph);
        this.activeTelegraph = null;
      }
      this.bossRig.setPose("defeat", 3.0);
      this.vfx.spawnShockwaveRing(this.bossPos, 0xa855f7, 7.5, 0.8);
      this.vfx.spawnBurst(new THREE.Vector3(this.bossPos.x, 1.8, this.bossPos.z), 0xfde68a, 45, 7.5, 0.9);
      this.engine.triggerShake(0.6);

      this.completeObjective("defeat");
      this.addScore(500);

      this.portalRig.group.visible = true;
      this.portalRig.setActive(true);
      this.engine.setBannerText(
        "WARDEN DEFEATED: Perform Portal Invocation (Circle / L) to seal the Shadow Rift!"
      );
      this.emitCaption(
        "dialogue",
        "Umbral Warden vanquished! Cast Portal Invocation (Circle / L) to claim the Ember & Shadow Sigils!",
        "center"
      );
    }

    this.updateBossHud();
    this.emitHud();
  }

  protected onShieldActivated(): void {}

  protected onAttackCast(): void {
    const bolt = this.vfx.createProjectileMesh("ember");
    const spawnPos = new THREE.Vector3(
      this.playerPos.x + Math.sin(this.playerFacing) * 0.9,
      1.1,
      this.playerPos.z + Math.cos(this.playerFacing) * 0.9
    );
    bolt.position.copy(spawnPos);
    this.engine.scene.add(bolt);

    let dir = new THREE.Vector3(Math.sin(this.playerFacing), 0, Math.cos(this.playerFacing)).normalize();
    if (!this.bossDefeated) {
      const toBoss = new THREE.Vector3(
        this.bossPos.x - spawnPos.x,
        0,
        this.bossPos.z - spawnPos.z
      ).normalize();
      if (dir.dot(toBoss) > 0.1 || spawnPos.distanceTo(this.bossPos) < 9.0) {
        dir = toBoss;
        this.playerFacing = Math.atan2(toBoss.x, toBoss.z);
      }
    }

    this.projectiles.push({
      mesh: bolt,
      vel: dir.multiplyScalar(15),
      kind: "ember",
      age: 0,
    });
  }

  protected onSpecialCast(): void {
    if (this.bossDefeated) return;
    if (this.bossArmor > 0) {
      this.bossArmor -= 1;
      this.bossRig.setArmorLayerCount(this.bossArmor);
      this.addScore(220);
      soundEngine.playSfx("switch");
      this.damageBoss(16, true);

      const broken = 2 - this.bossArmor;
      this.objectives[1].label = `Break Shadow Armor with Astral Pulse (${broken}/2)`;
      this.vfx.spawnShockwaveRing(this.bossPos, 0xa855f7, 5.2, 0.55);
      this.emitCaption("sound", "[ARMOR SHATTERED] Warden Shadow Armor layer destroyed!", "right");
      if (this.bossArmor <= 0) {
        this.completeObjective("armor");
        this.engine.setBannerText(
          "ARMOR SHATTERED: Fire Ember Bolts (Closed Fist / J) to defeat the Umbral Warden!"
        );
      }
    } else {
      this.damageBoss(20, true);
      this.addScore(140);
    }
    this.updateBossHud();
    this.emitHud();
  }

  protected onPortalCast(): void {
    if (!this.bossDefeated) {
      this.emitCaption(
        "sound",
        "[RIFT UNSTABLE] Defeat the Umbral Warden before sealing the Shadow Rift.",
        "center"
      );
      return;
    }
    this.completeObjective("portal");
    this.addScore(450);
    const p = this.portalRig.group.position;
    this.vfx.spawnShockwaveRing(p, 0xa855f7, 7.5, 0.75);
    this.vfx.spawnBurst(new THREE.Vector3(p.x, 1.8, p.z), 0xf59e0b, 42, 7.2, 0.85);
    this.scheduleLater(650, () => this.finishLevel());
  }

  protected getStallHint(): string {
    if (this.bossArmor > 0) {
      return "Use Astral Pulse (Two Fingers / K) twice to shatter the Warden's Shadow Armor, and Open Palm (Space) to parry Shadow Lances!";
    }
    if (!this.bossDefeated) {
      return "The Warden's armor is shattered! Cast Ember Bolts (Closed Fist / J) while blocking lances with Shield.";
    }
    return "Trace a Circle in the air (or press L) to seal the Shadow Rift and claim the Ember & Shadow Sigils!";
  }

  protected onUpdate(dt: number, elapsed: number): void {
    // Animate braziers
    this.braziers.forEach((b) => {
      b.flame.rotation.y += dt * 3.0;
      b.flame.scale.setScalar(0.88 + Math.sin(elapsed * 8 + b.phase) * 0.16);
      b.light.intensity = 1.6 + Math.sin(elapsed * 10 + b.phase) * 0.45;
    });

    // Boss movement & facing
    if (!this.bossDefeated) {
      this.bossPos.z = Math.sin(elapsed * 1.15) * 2.5;
      this.bossRig.group.position.copy(this.bossPos);
      const bossFace = Math.atan2(
        this.playerPos.x - this.bossPos.x,
        this.playerPos.z - this.bossPos.z
      );
      this.bossRig.group.rotation.y = this.lerpAngle(this.bossRig.group.rotation.y, bossFace, dt * 5);

      this.attackCooldown -= dt;
      if (this.attackCooldown <= 0 && !this.telegraphing) {
        this.beginBossTelegraph();
        this.attackCooldown = this.accessibility?.extendedTiming ? 3.8 : 2.7;
      }
    }

    this.bossRig.update(dt, elapsed, !this.bossDefeated);
    this.engine.setOverheadLabel(
      "boss",
      this.bossDefeated ? null : this.bossRig.getHeadWorldPos(),
      this.bossArmor > 0 ? `Umbral Warden (Armor: ${this.bossArmor})` : "Umbral Warden (Vulnerable)",
      this.bossArmor > 0 ? "#c084fc" : "#fb7185"
    );

    if (this.portalRig.group.visible) {
      this.portalRig.update(dt, elapsed);
      this.engine.setOverheadLabel(
        "portal",
        new THREE.Vector3(this.portalRig.group.position.x, 3.8, 0),
        "Shadow Rift (Seal with L!)",
        "#fde68a"
      );
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += dt * 6;

      let remove = p.age > 3.2 || Math.abs(p.mesh.position.x) > 13 || Math.abs(p.mesh.position.z) > 8;

      if (!remove && p.kind === "shadow") {
        const dist = Math.hypot(
          p.mesh.position.x - this.playerPos.x,
          p.mesh.position.z - this.playerPos.z
        );
        if (dist < 1.38 && (this.shieldActive || this.playerPos.y < 0.95)) {
          remove = true;
          if (this.shieldActive) {
            this.parriedCount += 1;
            this.addScore(120);
            soundEngine.playSfx("parry");
            this.energy = Math.min(this.maxEnergy, this.energy + 14);
            this.vfx.spawnShockwaveRing(this.playerPos, 0x22d3ee, 3.8, 0.4);
            this.vfx.spawnBurst(p.mesh.position, 0x22d3ee, 22, 5.2, 0.5);
            this.objectives[0].label = `Parry 2 Shadow Lances with Arcane Shield (${Math.min(2, this.parriedCount)}/2)`;
            this.emitCaption("sound", `[PARRIED] Deflected Shadow Lance (${this.parriedCount}/2)!`, "center");
            if (this.parriedCount >= 2) {
              this.completeObjective("parry");
            }
          } else {
            this.damagePlayer(15, "Shadow Lance");
          }
          this.emitHud();
        }
      } else if (!remove && p.kind === "ember" && !this.bossDefeated) {
        const dist = Math.hypot(
          p.mesh.position.x - this.bossPos.x,
          p.mesh.position.z - this.bossPos.z
        );
        if (dist < 1.55) {
          remove = true;
          this.addScore(110);
          this.damageBoss(22, false);
        }
      }

      if (remove) {
        this.engine.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }
}
