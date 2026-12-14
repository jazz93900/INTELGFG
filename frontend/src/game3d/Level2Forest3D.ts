import * as THREE from "three";
import { soundEngine } from "../audio/SoundEngine";
import { BaseLevel3D } from "./BaseLevel3D";
import { CharacterRig3D } from "./CharacterRig3D";
import { PortalRig } from "./ElementalVFX3D";

interface ForestGate {
  x: number;
  mesh: THREE.Mesh;
  frame: THREE.Group;
  open: boolean;
}

interface RuneSwitch {
  group: THREE.Group;
  crown: THREE.Mesh;
  halo: THREE.Mesh;
  light: THREE.PointLight;
  pos: THREE.Vector3;
  gateIndex: number;
  active: boolean;
}

interface EnergyCrystal {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  collected: boolean;
}

interface ForestWisp {
  rig: CharacterRig3D;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
  stunUntil: number;
  hitCooldown: number;
}

export class Level2Forest3D extends BaseLevel3D {
  public readonly levelNumber = 2;
  public readonly levelTitle = "The Enchanted Forest";

  private dryadNpc!: CharacterRig3D;
  private portalRig!: PortalRig;
  private gates: ForestGate[] = [];
  private switches: RuneSwitch[] = [];
  private crystals: EnergyCrystal[] = [];
  private wisps: ForestWisp[] = [];
  private bolts: Array<{ mesh: THREE.Group; vel: THREE.Vector3; age: number }> = [];

  private crystalsCollected = 0;
  private switchesActivated = 0;
  private portalReady = false;

  protected onInit(): void {
    this.gates = [];
    this.switches = [];
    this.crystals = [];
    this.wisps = [];
    this.bolts = [];
    this.crystalsCollected = 0;
    this.switchesActivated = 0;
    this.portalReady = false;

    this.playerPos.set(-8.5, 0, 0);
    this.playerFacing = Math.PI / 2;

    this.engine.buildAtmosphere({
      skyColor: 0x03121a,
      fogColor: 0x051a24,
      fogDensity: 0.02,
      ambientColor: 0x10b981,
      keyLightColor: 0xa7f3d0,
      rimLightColor: 0x22d3ee,
      moteColor: 0x34d399,
    });

    // Forest Sanctuary Glade Island
    this.buildStoneIsland(12.2, 6.8, 0x082f28, 0x34d399, 0x041815);

    // Glowing mossy path down the center
    const pathMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 2.2),
      new THREE.MeshStandardMaterial({
        color: 0x064e3b,
        emissive: 0x047857,
        emissiveIntensity: 0.25,
        roughness: 0.85,
      })
    );
    pathMesh.rotation.x = -Math.PI / 2;
    pathMesh.position.y = 0.02;
    this.engine.scene.add(pathMesh);

    // Stylized 3D Spirit Trees along north & south borders
    for (let i = 0; i < 10; i++) {
      const tx = -9.2 + i * 2.05;
      const tz = i % 2 === 0 ? -5.1 : 5.1;
      this.createSpiritTree(tx, tz, i);
    }

    // Friendly Forest Dryad NPC: Sylva
    this.dryadNpc = new CharacterRig3D({
      archetype: "mentor_spirit",
      primaryColor: 0x065f46,
      accentColor: 0x34d399,
      scale: 0.98,
    });
    this.dryadNpc.group.position.set(-7.6, 0, -4.1);
    this.engine.scene.add(this.dryadNpc.group);

    // Two Rune Force-Field Gates
    this.createRuneGate(-2.0, 0x7c3aed, 0x22d3ee);
    this.createRuneGate(4.0, 0x059669, 0x34d399);

    // Two Rune Switches to unseal gates
    const swSpecs = [
      { pos: new THREE.Vector3(-4.2, 0, -3.1), color: 0xf59e0b, gateIndex: 0 },
      { pos: new THREE.Vector3(1.2, 0, 3.1), color: 0x22d3ee, gateIndex: 1 },
    ];
    swSpecs.forEach((spec) => {
      const pillar = this.vfx.createRunePillar(spec.color, 1.35);
      pillar.group.position.copy(spec.pos);
      this.engine.scene.add(pillar.group);
      this.switches.push({
        ...pillar,
        pos: spec.pos,
        gateIndex: spec.gateIndex,
        active: false,
      });
    });

    // 4 Floating Cyan Energy Crystals
    const crystalCoords = [
      new THREE.Vector3(-5.2, 0, 2.8),
      new THREE.Vector3(0.4, 0, -2.8),
      new THREE.Vector3(2.4, 0, 0.2),
      new THREE.Vector3(6.2, 0, -2.5),
    ];
    crystalCoords.forEach((pos) => {
      const mesh = this.vfx.createCrystalMesh(0x22d3ee);
      mesh.position.copy(pos);
      this.engine.scene.add(mesh);
      this.crystals.push({ mesh, pos, collected: false });
    });

    // 2 Wandering Elemental Wisp NPCs
    const wispSpecs = [
      { x: 0.8, z: 0, phase: 0, speed: 1.9 },
      { x: 6.2, z: 1.5, phase: 2.1, speed: 2.3 },
    ];
    wispSpecs.forEach((ws) => {
      const rig = new CharacterRig3D({
        archetype: "forest_wisp",
        primaryColor: 0x7c3aed,
        accentColor: 0xf43f5e,
        scale: 0.95,
      });
      rig.group.position.set(ws.x, 0, ws.z);
      this.engine.scene.add(rig.group);
      this.wisps.push({
        rig,
        baseX: ws.x,
        baseZ: ws.z,
        phase: ws.phase,
        speed: ws.speed,
        stunUntil: 0,
        hitCooldown: 0,
      });
    });

    // East Verdant Portal
    this.portalRig = this.vfx.createPortalRig(
      new THREE.Vector3(8.9, 0, 0),
      0x34d399,
      0x22d3ee,
      1.0
    );
    this.portalRig.setActive(false);

    this.objectives = [
      { id: "switches", label: "Activate 2 Rune Switches to unseal gates (0/2)", completed: false },
      { id: "crystals", label: "Collect 4 Energy Crystals (0/4)", completed: false },
      { id: "portal", label: "Invoke the East Forest Portal", completed: false },
    ];

    this.engine.setBannerText(
      "SYLVA: Strike the glowing Rune Switches (Ember Bolt / J or Astral Pulse / K) to unseal the forest gates!"
    );
    this.emitCaption(
      "dialogue",
      "Sylva (Forest Spirit): Unseal both Rune Gates, gather 4 Crystals, and raise Shield near Wisps!",
      "center"
    );
  }

  private createSpiritTree(x: number, z: number, idx: number) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.34, 1.9, 7),
      new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.9 })
    );
    trunk.position.y = 0.95;
    trunk.castShadow = true;
    tree.add(trunk);

    const canopyColor = idx % 2 === 0 ? 0x059669 : 0x0d9488;
    const canopyMat = new THREE.MeshStandardMaterial({
      color: canopyColor,
      emissive: 0x10b981,
      emissiveIntensity: 0.25,
      roughness: 0.55,
    });
    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.7, 7), canopyMat);
    cone1.position.y = 2.2;
    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.78, 1.35, 7), canopyMat);
    cone2.position.y = 3.05;
    tree.add(cone1, cone2);

    this.engine.scene.add(tree);
  }

  private createRuneGate(x: number, colorHex: number, trimHex: number) {
    const barrier = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 3.0, 9.6),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.48,
      })
    );
    barrier.position.set(x, 1.5, 0);
    this.engine.scene.add(barrier);

    const frame = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: trimHex,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const postN = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 0.45), postMat);
    postN.position.set(x, 1.7, -4.9);
    const postS = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, 0.45), postMat);
    postS.position.set(x, 1.7, 4.9);
    frame.add(postN, postS);
    this.engine.scene.add(frame);

    this.gates.push({ x, mesh: barrier, frame, open: false });
  }

  protected override applyPlayerMovement(dx: number, dz: number) {
    const nextX = THREE.MathUtils.clamp(
      this.playerPos.x + dx,
      this.arenaBounds.minX,
      this.arenaBounds.maxX
    );
    const nextZ = THREE.MathUtils.clamp(
      this.playerPos.z + dz,
      this.arenaBounds.minZ,
      this.arenaBounds.maxZ
    );

    // Block crossing closed gates
    for (const gate of this.gates) {
      if (gate.open) continue;
      if (Math.abs(nextX - gate.x) < 0.72) {
        return;
      }
    }
    this.playerPos.x = nextX;
    this.playerPos.z = nextZ;
  }

  private activateSwitch(idx: number) {
    const sw = this.switches[idx];
    if (!sw || sw.active) return;
    sw.active = true;
    const mat = sw.crown.material as THREE.MeshStandardMaterial;
    mat.color.setHex(0x34d399);
    mat.emissive.setHex(0x34d399);
    mat.emissiveIntensity = 1.4;
    sw.light.color.setHex(0x34d399);
    sw.light.intensity = 3.2;

    const gate = this.gates[sw.gateIndex];
    if (gate && !gate.open) {
      gate.open = true;
      gate.mesh.visible = false;
      this.vfx.spawnShockwaveRing(new THREE.Vector3(gate.x, 0.2, 0), 0x34d399, 5.2, 0.55);
      this.vfx.spawnBurst(new THREE.Vector3(gate.x, 1.5, 0), 0x34d399, 32, 6.2, 0.7);
    }

    this.switchesActivated += 1;
    this.addScore(180);
    soundEngine.playSfx("switch");
    this.vfx.spawnShockwaveRing(sw.pos, 0xfde68a, 3.6, 0.45);
    this.emitCaption("sound", `[GATE UNSEALED] Ancient Barrier ${idx + 1} opened!`, "center");
    this.objectives[0].label = `Activate 2 Rune Switches to unseal gates (${this.switchesActivated}/2)`;
    if (this.switchesActivated >= 2) {
      this.completeObjective("switches");
    }
    this.checkPortalUnlock();
    this.emitHud();
  }

  private checkPortalUnlock() {
    if (this.switchesActivated >= 2 && this.crystalsCollected >= 4 && !this.portalReady) {
      this.portalReady = true;
      this.portalRig.setActive(true);
      this.engine.setBannerText(
        "PORTAL UNSEALED: Approach the East Forest Portal and cast Portal Invocation (Circle / L)!"
      );
      this.emitCaption(
        "dialogue",
        "Sylva: The East Forest Portal shines! Approach it and trace a Circle (or press L)!",
        "right"
      );
    }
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

    let aimDir = new THREE.Vector3(
      Math.sin(this.playerFacing),
      0,
      Math.cos(this.playerFacing)
    ).normalize();

    // Gentle aim assist toward nearest inactive switch
    const inactiveSwitches = this.switches.filter((s) => !s.active);
    if (inactiveSwitches.length > 0) {
      let best: RuneSwitch | null = null;
      let bestDist = Infinity;
      for (const sw of inactiveSwitches) {
        const d = spawnPos.distanceTo(sw.pos);
        if (d < bestDist) {
          bestDist = d;
          best = sw;
        }
      }
      if (best && bestDist < 9.5) {
        const toSw = new THREE.Vector3(
          best.pos.x - spawnPos.x,
          0,
          best.pos.z - spawnPos.z
        ).normalize();
        if (aimDir.dot(toSw) > 0.1 || bestDist < 6.5) {
          aimDir = toSw;
          this.playerFacing = Math.atan2(toSw.x, toSw.z);
        }
      }
    }

    this.bolts.push({
      mesh: boltMesh,
      vel: aimDir.multiplyScalar(14),
      age: 0,
    });
  }

  protected onSpecialCast(): void {
    const range = this.accessibility?.simplifiedMode ? 12 : 4.5;
    this.switches.forEach((sw, idx) => {
      if (sw.active) return;
      if (this.playerPos.distanceTo(sw.pos) <= range) {
        this.activateSwitch(idx);
      }
    });

    // Stun nearby wisps briefly
    this.wisps.forEach((w) => {
      if (this.playerPos.distanceTo(w.rig.group.position) <= range + 1.5) {
        w.stunUntil = this.elapsedSec + 2.5;
        this.vfx.spawnBurst(
          new THREE.Vector3(w.rig.group.position.x, 1.2, w.rig.group.position.z),
          0xa855f7,
          16,
          4.0,
          0.45
        );
      }
    });
  }

  protected onPortalCast(): void {
    if (!this.portalReady) {
      this.emitCaption(
        "sound",
        "[PORTAL SEALED] Unlock both Rune Gates and gather all 4 Crystals first.",
        "center"
      );
      return;
    }
    const dist = this.playerPos.distanceTo(this.portalRig.group.position);
    if (dist > 5.0 && !this.accessibility?.simplifiedMode) {
      this.emitCaption("dialogue", "Move closer to the East Forest Portal before channeling!", "right");
      return;
    }
    this.completeObjective("portal");
    this.addScore(400);
    const p = this.portalRig.group.position;
    this.vfx.spawnShockwaveRing(p, 0x34d399, 7.2, 0.7);
    this.vfx.spawnBurst(new THREE.Vector3(p.x, 1.8, p.z), 0x34d399, 36, 7.0, 0.8);
    this.scheduleLater(600, () => this.finishLevel());
  }

  protected getStallHint(): string {
    if (this.switchesActivated < 2) {
      return "Aim toward a glowing Rune Switch and cast Ember Bolt (Closed Fist / J), or get close and cast Astral Pulse (Two Fingers / K).";
    }
    if (this.crystalsCollected < 4) {
      return "Walk over all 4 cyan Energy Crystals using WASD or Arrow keys. Raise Shield (Open Palm / Space) near Wisps!";
    }
    return "Approach the East Forest Portal and trace a Circle (or press L) to claim the Sigil of Verdance!";
  }

  protected onUpdate(dt: number, elapsed: number): void {
    // Dryad NPC faces player
    const dryadAng = Math.atan2(
      this.playerPos.x - this.dryadNpc.group.position.x,
      this.playerPos.z - this.dryadNpc.group.position.z
    );
    this.dryadNpc.group.rotation.y = this.lerpAngle(this.dryadNpc.group.rotation.y, dryadAng, dt * 4);
    this.dryadNpc.update(dt, elapsed, false);
    this.engine.setOverheadLabel(
      "dryad",
      this.dryadNpc.getHeadWorldPos(),
      "Sylva (Forest Spirit)",
      "#34d399"
    );

    this.portalRig.update(dt, elapsed);
    this.engine.setOverheadLabel(
      "portal",
      new THREE.Vector3(this.portalRig.group.position.x, 3.8, 0),
      this.portalReady ? "Verdant Portal (Ready!)" : "Verdant Portal (Sealed)",
      this.portalReady ? "#34d399" : "#94a3b8"
    );

    // Switches animation
    this.switches.forEach((sw, idx) => {
      sw.crown.rotation.y += dt * (sw.active ? 3.2 : 1.1);
      sw.crown.position.y = 2.2 + Math.sin(elapsed * 2.5 + idx) * 0.1;
      sw.halo.rotation.z += dt * 1.4;
      this.engine.setOverheadLabel(
        `switch-${idx}`,
        sw.active ? null : new THREE.Vector3(sw.pos.x, 3.0, sw.pos.z),
        `Rune Switch ${idx + 1}`,
        "#fde68a"
      );
    });

    // Energy Crystals rotation & pickup
    this.crystals.forEach((c, idx) => {
      if (c.collected) return;
      c.mesh.rotation.y += dt * 2.0;
      c.mesh.position.y = Math.sin(elapsed * 2.8 + idx) * 0.15;
      if (this.playerPos.distanceTo(c.pos) < 1.35) {
        c.collected = true;
        this.engine.scene.remove(c.mesh);
        this.crystalsCollected += 1;
        this.addScore(140);
        soundEngine.playSfx("crystal");
        this.energy = Math.min(this.maxEnergy, this.energy + 18);
        this.vfx.spawnBurst(new THREE.Vector3(c.pos.x, 1.0, c.pos.z), 0x22d3ee, 22, 5.0, 0.55);
        this.emitCaption("sound", `[CRYSTAL] Energy Crystal collected (${this.crystalsCollected}/4)`, "center");
        this.objectives[1].label = `Collect 4 Energy Crystals (${this.crystalsCollected}/4)`;
        if (this.crystalsCollected >= 4) {
          this.completeObjective("crystals");
        }
        this.checkPortalUnlock();
        this.emitHud();
      }
    });

    // Wandering Forest Wisps
    this.wisps.forEach((w, idx) => {
      if (w.hitCooldown > 0) w.hitCooldown -= dt;
      if (elapsed > w.stunUntil) {
        const nextZ = w.baseZ + Math.sin(elapsed * w.speed + w.phase) * 3.4;
        const nextX = w.baseX + Math.cos(elapsed * (w.speed * 0.6) + w.phase) * 1.1;
        w.rig.group.position.set(nextX, 0, nextZ);
        w.rig.group.rotation.y = elapsed * 1.5;
      }
      w.rig.update(dt, elapsed, elapsed > w.stunUntil);
      this.engine.setOverheadLabel(
        `wisp-${idx}`,
        w.rig.getHeadWorldPos(),
        elapsed < w.stunUntil ? "Wisp (Stunned)" : "Forest Wisp",
        elapsed < w.stunUntil ? "#c084fc" : "#fb7185"
      );

      const dist = Math.hypot(
        w.rig.group.position.x - this.playerPos.x,
        w.rig.group.position.z - this.playerPos.z
      );
      if (dist < 1.35 && this.playerPos.y < 0.9 && w.hitCooldown <= 0 && elapsed > w.stunUntil) {
        w.hitCooldown = 1.25;
        this.damagePlayer(12, "Forest Wisp");
      }
    });

    // Ember bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.y += dt * 5;

      let remove = b.age > 2.5 || Math.abs(b.mesh.position.x) > 13 || Math.abs(b.mesh.position.z) > 8;
      if (!remove) {
        this.switches.forEach((sw, idx) => {
          if (sw.active || remove) return;
          const dist = Math.hypot(b.mesh.position.x - sw.pos.x, b.mesh.position.z - sw.pos.z);
          if (dist < 1.25) {
            remove = true;
            this.activateSwitch(idx);
          }
        });
      }

      if (remove) {
        this.engine.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }
  }
}
