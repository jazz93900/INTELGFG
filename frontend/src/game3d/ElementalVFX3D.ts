import * as THREE from "three";

interface ActiveRing {
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  maxScale: number;
  material: THREE.MeshBasicMaterial;
}

interface ActiveParticleBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  duration: number;
  material: THREE.PointsMaterial;
}

export interface PortalRig {
  group: THREE.Group;
  rings: THREE.Mesh[];
  vortexMat: THREE.ShaderMaterial;
  light: THREE.PointLight;
  setActive: (active: boolean) => void;
  update: (dt: number, elapsed: number) => void;
}

export interface ShieldDomeRig {
  group: THREE.Group;
  domeMat: THREE.ShaderMaterial;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  setVisible: (visible: boolean) => void;
  update: (dt: number, elapsed: number) => void;
}

const SHIELD_VERT = `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SHIELD_FRAG = `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);
    float scan = 0.5 + 0.5 * sin(vUv.y * 28.0 - uTime * 5.5);
    float hex = 0.5 + 0.5 * sin(vUv.x * 36.0 + uTime * 2.0) * cos(vUv.y * 20.0);
    float alpha = clamp((fresnel * 0.85 + scan * 0.14 + hex * 0.08) * uIntensity, 0.0, 0.92);
    vec3 col = mix(uColor, vec3(0.95, 0.98, 1.0), fresnel * 0.45);
    gl_FragColor = vec4(col, alpha);
  }
`;

const VORTEX_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VORTEX_FRAG = `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uActive;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float angle = atan(p.y, p.x);
    float swirl = sin(angle * 5.0 - r * 10.0 + uTime * 3.8);
    float rings = sin(r * 16.0 - uTime * 4.5);
    float core = smoothstep(0.65, 0.0, r);
    float edgeFade = smoothstep(1.0, 0.72, r);
    float pattern = clamp(0.45 + 0.35 * swirl + 0.25 * rings + core * 0.6, 0.0, 1.0);
    vec3 col = mix(uColorA, uColorB, pattern);
    col += vec3(0.9, 0.95, 1.0) * core * 0.6;
    float alpha = edgeFade * mix(0.22, 0.94, uActive) * (0.55 + 0.45 * pattern);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Manages elemental 3D VFX: Fresnel shields, vortex portals, shockwave rings, particles & projectiles.
 */
export class ElementalVFXManager {
  private scene: THREE.Scene;
  private rings: ActiveRing[] = [];
  private bursts: ActiveParticleBurst[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  public createShieldDome(colorHex = 0x22d3ee): ShieldDomeRig {
    const group = new THREE.Group();
    const domeMat = new THREE.ShaderMaterial({
      vertexShader: SHIELD_VERT,
      fragmentShader: SHIELD_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(colorHex) },
        uIntensity: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.38, 28, 20), domeMat);
    dome.position.y = 0.95;
    group.add(dome);

    const ringMatA = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.035, 8, 48), ringMatA);
    ringA.position.y = 0.95;
    ringA.rotation.x = Math.PI / 2.4;
    group.add(ringA);

    const ringMatB = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.025, 8, 48), ringMatB);
    ringB.position.y = 0.95;
    ringB.rotation.y = Math.PI / 3;
    group.add(ringB);

    group.visible = false;
    this.scene.add(group);

    return {
      group,
      domeMat,
      ringA,
      ringB,
      setVisible: (v: boolean) => {
        group.visible = v;
      },
      update: (dt: number, elapsed: number) => {
        if (!group.visible) return;
        domeMat.uniforms.uTime.value = elapsed;
        ringA.rotation.z += dt * 2.4;
        ringB.rotation.x += dt * 1.9;
        ringB.rotation.z -= dt * 1.6;
      },
    };
  }

  public createPortalRig(
    pos: THREE.Vector3,
    colorA = 0x22d3ee,
    colorB = 0xa855f7,
    scale = 1.0
  ): PortalRig {
    const group = new THREE.Group();
    group.position.copy(pos);
    group.scale.setScalar(scale);

    // Stone pedestal base
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.05, 0.35, 16),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.65,
        metalness: 0.35,
      })
    );
    base.position.y = 0.18;
    base.receiveShadow = true;
    group.add(base);

    // Swirling shader vortex disc
    const vortexMat = new THREE.ShaderMaterial({
      vertexShader: VORTEX_VERT,
      fragmentShader: VORTEX_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(colorA) },
        uColorB: { value: new THREE.Color(colorB) },
        uActive: { value: 0.15 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.42, 40), vortexMat);
    vortex.position.y = 1.95;
    group.add(vortex);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.58, 0.12, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: colorA,
        emissiveIntensity: 0.45,
        metalness: 0.6,
        roughness: 0.3,
      })
    );
    outerRing.position.y = 1.95;
    group.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.36, 0.045, 10, 48),
      new THREE.MeshBasicMaterial({
        color: colorB,
        transparent: true,
        opacity: 0.85,
      })
    );
    innerRing.position.y = 1.95;
    group.add(innerRing);

    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.03, 8, 48),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.55,
      })
    );
    haloRing.position.y = 1.95;
    group.add(haloRing);

    const light = new THREE.PointLight(colorA, 1.2, 10);
    light.position.y = 2.0;
    group.add(light);

    this.scene.add(group);
    let isActivated = false;

    return {
      group,
      rings: [outerRing, innerRing, haloRing],
      vortexMat,
      light,
      setActive: (active: boolean) => {
        isActivated = active;
        vortexMat.uniforms.uActive.value = active ? 1.0 : 0.15;
        light.intensity = active ? 4.2 : 1.0;
      },
      update: (dt: number, elapsed: number) => {
        vortexMat.uniforms.uTime.value = elapsed;
        const speed = isActivated ? 1.9 : 0.35;
        innerRing.rotation.z += dt * speed;
        haloRing.rotation.z -= dt * speed * 0.7;
        haloRing.rotation.y = Math.sin(elapsed * 1.4) * 0.35;
        outerRing.rotation.z += dt * speed * 0.25;
      },
    };
  }

  public spawnShockwaveRing(
    pos: THREE.Vector3,
    colorHex: number,
    maxScale = 4.2,
    duration = 0.48
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 36), mat);
    mesh.position.set(pos.x, Math.max(0.18, pos.y), pos.z);
    mesh.rotation.x = -Math.PI / 2;
    this.scene.add(mesh);

    this.rings.push({
      mesh,
      age: 0,
      duration,
      maxScale,
      material: mat,
    });
  }

  public spawnBurst(
    pos: THREE.Vector3,
    colorHex: number,
    count = 26,
    speed = 5.5,
    duration = 0.65
  ) {
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.75;
      const spd = speed * (0.45 + Math.random() * 0.75);
      velocities[i * 3] = Math.cos(theta) * Math.sin(phi) * spd;
      velocities[i * 3 + 1] = Math.cos(phi) * spd * 0.85 + 1.0;
      velocities[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * spd;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: colorHex,
      size: 0.24,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, material);
    this.scene.add(points);

    this.bursts.push({
      points,
      velocities,
      age: 0,
      duration,
      material,
    });
  }

  public createProjectileMesh(kind: "ember" | "shadow" | "void"): THREE.Group {
    const group = new THREE.Group();
    const coreColor =
      kind === "ember" ? 0xfbbf24 : kind === "shadow" ? 0xc084fc : 0x6366f1;
    const outerColor =
      kind === "ember" ? 0xf97316 : kind === "shadow" ? 0xe11d48 : 0xa855f7;

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    group.add(core);

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 12),
      new THREE.MeshBasicMaterial({
        color: coreColor,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      })
    );
    group.add(shell);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({
        color: outerColor,
        transparent: true,
        opacity: 0.88,
      })
    );
    group.add(halo);

    const light = new THREE.PointLight(coreColor, 2.4, 6);
    group.add(light);

    return group;
  }

  public createCrystalMesh(colorHex = 0x22d3ee): THREE.Group {
    const group = new THREE.Group();
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.58, 0),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.75,
        roughness: 0.18,
        metalness: 0.25,
        transparent: true,
        opacity: 0.92,
      })
    );
    crystal.scale.set(0.85, 1.35, 0.85);
    crystal.position.y = 0.95;
    crystal.castShadow = true;
    group.add(crystal);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.03, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.65,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.25;
    group.add(ring);

    const light = new THREE.PointLight(colorHex, 1.4, 5);
    light.position.y = 1.0;
    group.add(light);

    return group;
  }

  public createRunePillar(colorHex: number, height = 2.2): {
    group: THREE.Group;
    crown: THREE.Mesh;
    halo: THREE.Mesh;
    light: THREE.PointLight;
  } {
    const group = new THREE.Group();

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.88, 0.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.25 })
    );
    plinth.position.y = 0.18;
    plinth.receiveShadow = true;
    group.add(plinth);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.54, height, 6),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.4 })
    );
    shaft.position.y = height * 0.5 + 0.3;
    shaft.castShadow = true;
    group.add(shaft);

    const crown = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.3,
      })
    );
    crown.position.y = height + 0.85;
    group.add(crown);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.04, 8, 32),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.1;
    group.add(halo);

    const light = new THREE.PointLight(colorHex, 1.4, 7);
    light.position.y = height + 0.9;
    group.add(light);

    return { group, crown, halo, light };
  }

  public createTelegraphLane(
    from: THREE.Vector3,
    to: THREE.Vector3,
    colorHex = 0xef4444
  ): THREE.Group {
    const group = new THREE.Group();
    const dir = new THREE.Vector3().subVectors(to, from);
    const length = Math.max(1, dir.length());
    const angle = Math.atan2(dir.x, dir.z);

    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, length),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.14, length * 0.5);

    const pivot = new THREE.Group();
    pivot.position.set(from.x, 0, from.z);
    pivot.rotation.y = angle;
    pivot.add(beam);
    group.add(pivot);

    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.95, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.set(from.x, 0.16, from.z);
    group.add(warnRing);

    this.scene.add(group);
    return group;
  }

  public update(dt: number) {
    // Update shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      const t = Math.min(1, r.age / r.duration);
      const scale = 0.5 + t * r.maxScale;
      r.mesh.scale.setScalar(scale);
      r.material.opacity = (1 - t) * 0.9;
      if (t >= 1) {
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.material.dispose();
        this.rings.splice(i, 1);
      }
    }

    // Update particle bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const t = Math.min(1, b.age / b.duration);
      const posAttr = b.points.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let j = 0; j < arr.length; j += 3) {
        arr[j] += b.velocities[j] * dt;
        arr[j + 1] += b.velocities[j + 1] * dt;
        arr[j + 2] += b.velocities[j + 2] * dt;
        b.velocities[j + 1] -= 5.8 * dt;
      }
      posAttr.needsUpdate = true;
      b.material.opacity = 1 - t;
      if (t >= 1) {
        this.scene.remove(b.points);
        b.points.geometry.dispose();
        b.material.dispose();
        this.bursts.splice(i, 1);
      }
    }
  }
}
