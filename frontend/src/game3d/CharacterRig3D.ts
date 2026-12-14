import * as THREE from "three";

export type RigPose = "idle" | "move" | "jump" | "cast" | "shield" | "hit" | "telegraph" | "defeat";

export type CharacterArchetype =
  | "player_mage"
  | "mentor_spirit"
  | "forest_wisp"
  | "umbral_warden"
  | "void_acolyte";

export interface CharacterRigOptions {
  archetype: CharacterArchetype;
  primaryColor?: number;
  accentColor?: number;
  scale?: number;
}

/**
 * Procedural articulated 3D character rig supporting player avatar, friendly NPC guides,
 * elemental wisps, and the multi-armored Umbral Warden boss.
 */
export class CharacterRig3D {
  public readonly group: THREE.Group;
  public readonly archetype: CharacterArchetype;

  private bodyPivot: THREE.Group;
  private headPivot: THREE.Group;
  private leftArmPivot: THREE.Group;
  private rightArmPivot: THREE.Group;
  private cloakMesh: THREE.Mesh | null = null;
  private coreOrb: THREE.Mesh | null = null;
  private staffTip: THREE.Mesh | null = null;
  private auraRing: THREE.Mesh | null = null;
  private armorPlates: THREE.Mesh[] = [];
  private orbitingShards: THREE.Mesh[] = [];
  private glowLight: THREE.PointLight;

  private pose: RigPose = "idle";
  private poseTimer = 0;
  private baseScale: number;

  constructor(options: CharacterRigOptions) {
    this.archetype = options.archetype;
    this.baseScale = options.scale ?? 1.0;

    this.group = new THREE.Group();
    this.group.scale.setScalar(this.baseScale);

    this.bodyPivot = new THREE.Group();
    this.headPivot = new THREE.Group();
    this.leftArmPivot = new THREE.Group();
    this.rightArmPivot = new THREE.Group();

    this.group.add(this.bodyPivot);

    const primary = options.primaryColor ?? this.defaultPrimary(options.archetype);
    const accent = options.accentColor ?? this.defaultAccent(options.archetype);

    this.glowLight = new THREE.PointLight(accent, 1.3, 6.5);
    this.glowLight.position.set(0, 1.5, 0.3);
    this.group.add(this.glowLight);

    if (options.archetype === "forest_wisp") {
      this.buildWispRig(primary, accent);
    } else if (options.archetype === "umbral_warden") {
      this.buildWardenRig(primary, accent);
    } else if (options.archetype === "void_acolyte") {
      this.buildVoidAcolyteRig(primary, accent);
    } else {
      this.buildHumanoidMageRig(primary, accent, options.archetype === "mentor_spirit");
    }
  }

  private defaultPrimary(archetype: CharacterArchetype): number {
    switch (archetype) {
      case "player_mage":
        return 0x1e293b;
      case "mentor_spirit":
        return 0x312e81;
      case "forest_wisp":
        return 0x059669;
      case "umbral_warden":
        return 0x1e1038;
      case "void_acolyte":
        return 0x3b0764;
    }
  }

  private defaultAccent(archetype: CharacterArchetype): number {
    switch (archetype) {
      case "player_mage":
        return 0x22d3ee;
      case "mentor_spirit":
        return 0xfde68a;
      case "forest_wisp":
        return 0x34d399;
      case "umbral_warden":
        return 0xa855f7;
      case "void_acolyte":
        return 0xf43f5e;
    }
  }

  private buildHumanoidMageRig(primary: number, accent: number, isSpirit: boolean) {
    const robeMat = new THREE.MeshStandardMaterial({
      color: primary,
      roughness: 0.48,
      metalness: 0.25,
      transparent: isSpirit,
      opacity: isSpirit ? 0.9 : 1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.45,
    });

    // Ground rune ring
    this.auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.032, 8, 36),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.72,
      })
    );
    this.auraRing.rotation.x = Math.PI / 2;
    this.auraRing.position.y = 0.08;
    this.group.add(this.auraRing);

    // Lower robe / cloak
    this.cloakMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.08, 12),
      robeMat
    );
    this.cloakMesh.position.y = 0.62;
    this.cloakMesh.castShadow = true;
    this.bodyPivot.add(this.cloakMesh);

    // Torso
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 0.62, 10),
      robeMat
    );
    torso.position.y = 1.24;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    // Glowing chest sigil
    this.coreOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      trimMat
    );
    this.coreOrb.position.set(0, 1.3, 0.27);
    this.bodyPivot.add(this.coreOrb);

    // Shoulder pauldrons
    const pauldronGeo = new THREE.SphereGeometry(0.16, 10, 8);
    const leftPauldron = new THREE.Mesh(pauldronGeo, trimMat);
    leftPauldron.position.set(-0.36, 1.48, 0);
    this.bodyPivot.add(leftPauldron);

    const rightPauldron = new THREE.Mesh(pauldronGeo, trimMat);
    rightPauldron.position.set(0.36, 1.48, 0);
    this.bodyPivot.add(rightPauldron);

    // Head + hood
    this.headPivot.position.set(0, 1.66, 0);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
    );
    head.position.y = 0.14;
    this.headPivot.add(head);

    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.31, 0.44, 10),
      robeMat
    );
    hood.position.set(0, 0.24, -0.04);
    hood.rotation.x = -0.18;
    this.headPivot.add(hood);

    // Glowing eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: accent });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    leftEye.position.set(-0.075, 0.15, 0.19);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    rightEye.position.set(0.075, 0.15, 0.19);
    this.headPivot.add(leftEye, rightEye);

    this.bodyPivot.add(this.headPivot);

    // Articulated arms
    this.leftArmPivot.position.set(-0.38, 1.44, 0);
    const leftArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 0.36, 4, 8),
      robeMat
    );
    leftArm.position.y = -0.22;
    this.leftArmPivot.add(leftArm);
    const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), trimMat);
    leftHand.position.y = -0.46;
    this.leftArmPivot.add(leftHand);
    this.bodyPivot.add(this.leftArmPivot);

    this.rightArmPivot.position.set(0.38, 1.44, 0);
    const rightArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.08, 0.36, 4, 8),
      robeMat
    );
    rightArm.position.y = -0.22;
    this.rightArmPivot.add(rightArm);

    // Arcane staff in right hand
    const staffShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.038, 1.45, 8),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.3 })
    );
    staffShaft.position.set(0, -0.18, 0.22);
    staffShaft.rotation.x = 0.25;
    this.rightArmPivot.add(staffShaft);

    this.staffTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), trimMat);
    this.staffTip.position.set(0, 0.56, 0.4);
    this.rightArmPivot.add(this.staffTip);

    this.bodyPivot.add(this.rightArmPivot);

    if (isSpirit) {
      // Orbiting wisdom shards around Mentor NPC
      for (let i = 0; i < 3; i++) {
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.11, 0),
          trimMat
        );
        this.group.add(shard);
        this.orbitingShards.push(shard);
      }
    }
  }

  private buildWispRig(primary: number, accent: number) {
    const coreMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: primary,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.2,
    });

    this.coreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), coreMat);
    this.coreOrb.position.y = 1.05;
    this.coreOrb.castShadow = true;
    this.bodyPivot.add(this.coreOrb);

    this.auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.04, 8, 28),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.75,
      })
    );
    this.auraRing.position.y = 1.05;
    this.bodyPivot.add(this.auraRing);

    // Orbiting elemental petals
    for (let i = 0; i < 4; i++) {
      const petal = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.34, 5),
        new THREE.MeshStandardMaterial({
          color: accent,
          emissive: primary,
          emissiveIntensity: 0.5,
        })
      );
      this.group.add(petal);
      this.orbitingShards.push(petal);
    }
  }

  private buildVoidAcolyteRig(primary: number, accent: number) {
    const mat = new THREE.MeshStandardMaterial({
      color: primary,
      emissive: 0x1e1b4b,
      roughness: 0.35,
      metalness: 0.5,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.95,
    });

    this.cloakMesh = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.25, 6), mat);
    this.cloakMesh.position.y = 0.85;
    this.bodyPivot.add(this.cloakMesh);

    this.coreOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), glowMat);
    this.coreOrb.position.y = 1.45;
    this.bodyPivot.add(this.coreOrb);

    this.auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.8 })
    );
    this.auraRing.position.y = 1.1;
    this.auraRing.rotation.x = Math.PI / 2;
    this.bodyPivot.add(this.auraRing);
  }

  private buildWardenRig(primary: number, accent: number) {
    const armorMat = new THREE.MeshStandardMaterial({
      color: primary,
      roughness: 0.32,
      metalness: 0.72,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    // Boss shadow aura ring
    this.auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.06, 10, 48),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.82,
      })
    );
    this.auraRing.rotation.x = Math.PI / 2;
    this.auraRing.position.y = 0.12;
    this.group.add(this.auraRing);

    // Floating dark cloak
    this.cloakMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 1.75, 8),
      armorMat
    );
    this.cloakMesh.position.y = 1.1;
    this.cloakMesh.castShadow = true;
    this.bodyPivot.add(this.cloakMesh);

    // Armored chest
    const chest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.45, 0.95, 8),
      armorMat
    );
    chest.position.y = 1.85;
    chest.castShadow = true;
    this.bodyPivot.add(chest);

    this.coreOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 1.1,
      })
    );
    this.coreOrb.position.set(0, 1.9, 0.45);
    this.bodyPivot.add(this.coreOrb);

    // Horned crown head
    this.headPivot.position.set(0, 2.48, 0);
    const helm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), armorMat);
    helm.position.y = 0.18;
    this.headPivot.add(helm);

    const hornGeo = new THREE.ConeGeometry(0.09, 0.55, 6);
    const hornL = new THREE.Mesh(hornGeo, emberMat);
    hornL.position.set(-0.28, 0.45, 0);
    hornL.rotation.z = 0.42;
    const hornR = new THREE.Mesh(hornGeo, emberMat);
    hornR.position.set(0.28, 0.45, 0);
    hornR.rotation.z = -0.42;
    this.headPivot.add(hornL, hornR);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.08, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    visor.position.set(0, 0.18, 0.32);
    this.headPivot.add(visor);
    this.bodyPivot.add(this.headPivot);

    // Massive clawed arms
    this.leftArmPivot.position.set(-0.78, 2.15, 0);
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.65, 4, 8), armorMat);
    armL.position.y = -0.35;
    const bladeL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 4), emberMat);
    bladeL.position.set(0, -0.82, 0.25);
    bladeL.rotation.x = Math.PI * 0.72;
    this.leftArmPivot.add(armL, bladeL);
    this.bodyPivot.add(this.leftArmPivot);

    this.rightArmPivot.position.set(0.78, 2.15, 0);
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.65, 4, 8), armorMat);
    armR.position.y = -0.35;
    const bladeR = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 4), emberMat);
    bladeR.position.set(0, -0.82, 0.25);
    bladeR.rotation.x = Math.PI * 0.72;
    this.rightArmPivot.add(armR, bladeR);
    this.bodyPivot.add(this.rightArmPivot);

    // 2 Orbiting Shadow Armor Shield Plates (visually shatter with Astral Pulse)
    for (let i = 0; i < 2; i++) {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 1.15, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0x9333ea,
          emissive: 0xa855f7,
          emissiveIntensity: 0.75,
          transparent: true,
          opacity: 0.88,
        })
      );
      this.group.add(plate);
      this.armorPlates.push(plate);
    }
  }

  public setArmorLayerCount(layers: number) {
    this.armorPlates.forEach((plate, idx) => {
      plate.visible = idx < layers;
    });
  }

  public setPose(pose: RigPose, duration = 0.42) {
    this.pose = pose;
    this.poseTimer = duration;
  }

  public getHeadWorldPos(target = new THREE.Vector3()): THREE.Vector3 {
    this.group.getWorldPosition(target);
    const height =
      this.archetype === "umbral_warden"
        ? 3.35 * this.baseScale
        : this.archetype === "forest_wisp"
        ? 1.9 * this.baseScale
        : 2.35 * this.baseScale;
    target.y += height;
    return target;
  }

  public update(dt: number, elapsed: number, isMoving = false) {
    if (this.poseTimer > 0) {
      this.poseTimer -= dt;
      if (this.poseTimer <= 0 && this.pose !== "defeat") {
        this.pose = isMoving ? "move" : "idle";
      }
    } else if (this.pose !== "defeat") {
      this.pose = isMoving ? "move" : "idle";
    }

    // Hover & breathing
    const hoverAmp = this.archetype === "mentor_spirit" || this.archetype === "forest_wisp" ? 0.16 : 0.06;
    const hoverBase = this.archetype === "mentor_spirit" ? 0.22 : 0;
    this.bodyPivot.position.y = hoverBase + Math.sin(elapsed * 2.8) * hoverAmp;

    if (this.coreOrb) {
      this.coreOrb.rotation.y += dt * 2.2;
      this.coreOrb.rotation.x += dt * 0.9;
    }
    if (this.staffTip) {
      this.staffTip.rotation.y += dt * 3.1;
    }
    if (this.auraRing) {
      this.auraRing.rotation.z += dt * 1.1;
      if (this.archetype === "forest_wisp") {
        this.auraRing.rotation.x += dt * 1.8;
      }
    }

    // Orbiting shards (mentor wisdom crystals or wisp petals)
    this.orbitingShards.forEach((shard, idx) => {
      const ang = elapsed * 2.1 + (idx * Math.PI * 2) / this.orbitingShards.length;
      const radius = this.archetype === "forest_wisp" ? 0.85 : 0.95;
      shard.position.set(
        Math.cos(ang) * radius,
        1.25 + Math.sin(elapsed * 3.2 + idx) * 0.18,
        Math.sin(ang) * radius
      );
      shard.rotation.y = -ang;
      shard.rotation.z += dt * 2.5;
    });

    // Orbiting Boss Shadow Armor Plates
    this.armorPlates.forEach((plate, idx) => {
      if (!plate.visible) return;
      const ang = elapsed * 2.3 + idx * Math.PI;
      plate.position.set(Math.cos(ang) * 1.45, 1.75, Math.sin(ang) * 1.45);
      plate.rotation.y = -ang + Math.PI / 2;
    });

    // Pose animations for limbs & torso
    const lerpSpeed = Math.min(1, dt * 11);
    let targetLArmX = 0;
    let targetLArmZ = 0.12;
    let targetRArmX = -0.15;
    let targetRArmZ = -0.12;
    let targetBodyRotX = 0;

    if (this.pose === "move") {
      const swing = Math.sin(elapsed * 10) * 0.55;
      targetLArmX = swing;
      targetRArmX = -swing * 0.65 - 0.2;
      targetBodyRotX = 0.08;
    } else if (this.pose === "jump") {
      targetLArmX = -2.1;
      targetLArmZ = 0.45;
      targetRArmX = -2.1;
      targetRArmZ = -0.45;
      targetBodyRotX = 0.14;
    } else if (this.pose === "cast") {
      targetRArmX = -1.35;
      targetLArmX = -0.55;
      targetBodyRotX = 0.12;
    } else if (this.pose === "shield") {
      targetLArmX = -1.1;
      targetLArmZ = -0.5;
      targetRArmX = -0.9;
      targetRArmZ = 0.45;
    } else if (this.pose === "telegraph") {
      targetLArmX = -1.75;
      targetRArmX = -1.75;
      targetLArmZ = 0.45;
      targetRArmZ = -0.45;
      targetBodyRotX = -0.14;
    } else if (this.pose === "hit") {
      targetBodyRotX = -0.28;
      targetLArmZ = 0.7;
      targetRArmZ = -0.7;
    } else if (this.pose === "defeat") {
      this.bodyPivot.position.y = THREE.MathUtils.lerp(this.bodyPivot.position.y, -0.7, dt * 3);
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 1.2, dt * 3);
      return;
    } else {
      targetLArmX = Math.sin(elapsed * 1.8) * 0.08;
      targetRArmX = -0.2 + Math.cos(elapsed * 1.8) * 0.08;
    }

    this.leftArmPivot.rotation.x = THREE.MathUtils.lerp(this.leftArmPivot.rotation.x, targetLArmX, lerpSpeed);
    this.leftArmPivot.rotation.z = THREE.MathUtils.lerp(this.leftArmPivot.rotation.z, targetLArmZ, lerpSpeed);
    this.rightArmPivot.rotation.x = THREE.MathUtils.lerp(this.rightArmPivot.rotation.x, targetRArmX, lerpSpeed);
    this.rightArmPivot.rotation.z = THREE.MathUtils.lerp(this.rightArmPivot.rotation.z, targetRArmZ, lerpSpeed);
    this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, targetBodyRotX, lerpSpeed);
  }
}
