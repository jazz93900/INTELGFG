import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { AccessibilitySettings } from "../types";

export interface AtmosphereConfig {
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  ambientColor: number;
  keyLightColor: number;
  rimLightColor: number;
  moteColor: number;
}

export interface BossHudState {
  visible: boolean;
  name: string;
  hp: number;
  maxHp: number;
  armorLayers: number;
  statusText: string;
}

/**
 * Core Three.js WebGL renderer, post-processing bloom, dynamic camera & 3D-projected HUD overlays.
 */
export class ThreeEngine {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private parentElement: HTMLElement;
  private resizeObserver: ResizeObserver;

  private shakeTrauma = 0;
  private cameraTarget = new THREE.Vector3(0, 0.8, 0);
  private baseCameraOffset = new THREE.Vector3(0, 12.8, 16.8);

  private ambientLight!: THREE.AmbientLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private starPoints: THREE.Points | null = null;
  private ambientMotes: THREE.Points | null = null;
  private motePositions: Float32Array | null = null;

  // Lightweight DOM overlays positioned over the 3D canvas
  private overlayRoot: HTMLDivElement;
  private bannerEl: HTMLDivElement;
  private sequenceEl: HTMLDivElement;
  private bossBarWrap: HTMLDivElement;
  private bossNameEl: HTMLDivElement;
  private bossFillEl: HTMLDivElement;
  private bossArmorEl: HTMLDivElement;
  private labelsLayer: HTMLDivElement;
  private overheadLabels = new Map<string, HTMLDivElement>();
  private projVec = new THREE.Vector3();

  private accessibility: AccessibilitySettings;

  constructor(parentElement: HTMLElement, accessibility: AccessibilitySettings) {
    this.parentElement = parentElement;
    this.accessibility = accessibility;

    // Ensure parent can position child overlays cleanly
    if (getComputedStyle(parentElement).position === "static") {
      parentElement.style.position = "relative";
    }
    parentElement.style.overflow = "hidden";

    const width = Math.max(320, parentElement.clientWidth || 960);
    const height = Math.max(240, parentElement.clientHeight || 540);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050816);

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 220);
    this.camera.position.copy(this.baseCameraOffset);
    this.camera.lookAt(this.cameraTarget);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";

    parentElement.innerHTML = "";
    parentElement.appendChild(this.renderer.domElement);

    // Post-processing bloom for elemental glow
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      this.getBloomStrength(),
      0.55,
      0.42
    );
    this.composer.addPass(this.bloomPass);

    this.setupLights();

    // DOM overlay layer
    this.overlayRoot = document.createElement("div");
    this.overlayRoot.style.cssText =
      "position:absolute;inset:0;pointer-events:none;z-index:10;font-family:Inter,system-ui,sans-serif;";
    parentElement.appendChild(this.overlayRoot);

    this.labelsLayer = document.createElement("div");
    this.labelsLayer.style.cssText = "position:absolute;inset:0;overflow:hidden;";
    this.overlayRoot.appendChild(this.labelsLayer);

    this.bannerEl = document.createElement("div");
    this.bannerEl.style.cssText =
      "position:absolute;top:12px;left:50%;transform:translateX(-50%);max-width:90%;padding:7px 14px;border-radius:12px;background:rgba(15,23,42,0.84);border:1px solid rgba(56,189,248,0.4);color:#e0f2fe;font-size:13px;font-weight:600;text-align:center;backdrop-filter:blur(8px);box-shadow:0 8px 24px rgba(0,0,0,0.45);display:none;";
    this.overlayRoot.appendChild(this.bannerEl);

    this.sequenceEl = document.createElement("div");
    this.sequenceEl.style.cssText =
      "position:absolute;bottom:64px;left:50%;transform:translateX(-50%);max-width:92%;padding:6px 14px;border-radius:10px;background:rgba(9,14,38,0.88);border:1px solid rgba(168,85,247,0.45);color:#a5f3fc;font-family:JetBrains Mono,monospace;font-size:12px;font-weight:600;text-align:center;backdrop-filter:blur(6px);display:none;";
    this.overlayRoot.appendChild(this.sequenceEl);

    this.bossBarWrap = document.createElement("div");
    this.bossBarWrap.style.cssText =
      "position:absolute;top:52px;right:16px;width:240px;padding:8px 10px;border-radius:12px;background:rgba(24,10,48,0.86);border:1px solid rgba(168,85,247,0.55);backdrop-filter:blur(8px);display:none;";
    this.bossNameEl = document.createElement("div");
    this.bossNameEl.style.cssText =
      "font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#f3e8ff;margin-bottom:4px;display:flex;justify-content:space-between;";
    const barTrack = document.createElement("div");
    barTrack.style.cssText =
      "height:8px;width:100%;border-radius:999px;background:#1f2937;overflow:hidden;";
    this.bossFillEl = document.createElement("div");
    this.bossFillEl.style.cssText =
      "height:100%;width:100%;background:linear-gradient(90deg,#a855f7,#ec4899);transition:width 120ms ease;";
    barTrack.appendChild(this.bossFillEl);
    this.bossArmorEl = document.createElement("div");
    this.bossArmorEl.style.cssText =
      "margin-top:5px;font-size:10px;font-weight:700;color:#fde68a;";
    this.bossBarWrap.appendChild(this.bossNameEl);
    this.bossBarWrap.appendChild(barTrack);
    this.bossBarWrap.appendChild(this.bossArmorEl);
    this.overlayRoot.appendChild(this.bossBarWrap);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(parentElement);
  }

  private getBloomStrength(): number {
    if (this.accessibility?.animationIntensity === "minimal") return 0.08;
    if (this.accessibility?.animationIntensity === "reduced") return 0.34;
    return 0.62;
  }

  private setupLights() {
    this.ambientLight = new THREE.AmbientLight(0x6366f1, 0.95);
    this.scene.add(this.ambientLight);

    const hemi = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.65);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.0);
    this.keyLight.position.set(10, 18, 12);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 55;
    const d = 16;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xa855f7, 1.35);
    this.rimLight.position.set(-12, 8, -10);
    this.scene.add(this.rimLight);
  }

  public buildAtmosphere(cfg: AtmosphereConfig) {
    const bgHex = this.accessibility?.highContrast ? 0x02040a : cfg.skyColor;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(
      this.accessibility?.highContrast ? 0x02040a : cfg.fogColor,
      cfg.fogDensity
    );
    this.ambientLight.color.setHex(cfg.ambientColor);
    this.keyLight.color.setHex(cfg.keyLightColor);
    this.rimLight.color.setHex(cfg.rimLightColor);

    if (this.starPoints) {
      this.scene.remove(this.starPoints);
      this.starPoints.geometry.dispose();
    }
    if (this.ambientMotes) {
      this.scene.remove(this.ambientMotes);
      this.ambientMotes.geometry.dispose();
    }

    // Skybox starfield
    const starCount = this.accessibility?.animationIntensity === "minimal" ? 160 : 420;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0x22d3ee),
      new THREE.Color(0xc084fc),
      new THREE.Color(0xfde68a),
      new THREE.Color(0xe0f2fe),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 42 + Math.random() * 55;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.55;
      starPos[i * 3] = r * Math.cos(theta) * Math.sin(phi);
      starPos[i * 3 + 1] = 6 + r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(theta) * Math.sin(phi) - 10;
      const c = palette[i % palette.length];
      starCol[i * 3] = c.r;
      starCol[i * 3 + 1] = c.g;
      starCol[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        size: 0.35,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.scene.add(this.starPoints);

    // Floating elemental motes around arena
    const moteCount =
      this.accessibility?.animationIntensity === "minimal"
        ? 30
        : this.accessibility?.animationIntensity === "reduced"
        ? 65
        : 120;
    this.motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      this.motePositions[i * 3] = (Math.random() - 0.5) * 24;
      this.motePositions[i * 3 + 1] = 0.4 + Math.random() * 5.2;
      this.motePositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(this.motePositions, 3));
    this.ambientMotes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: cfg.moteColor,
        size: 0.18,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.ambientMotes);
  }

  public updateAccessibility(settings: AccessibilitySettings) {
    this.accessibility = settings;
    this.bloomPass.strength = this.getBloomStrength();
    if (settings.highContrast) {
      this.scene.background = new THREE.Color(0x02040a);
    }
  }

  public setBannerText(text: string | null) {
    if (!text) {
      this.bannerEl.style.display = "none";
      return;
    }
    this.bannerEl.textContent = text;
    this.bannerEl.style.display = "block";
  }

  public setSequenceText(text: string | null) {
    if (!text) {
      this.sequenceEl.style.display = "none";
      return;
    }
    this.sequenceEl.textContent = text;
    this.sequenceEl.style.display = "block";
  }

  public setBossHud(state: BossHudState | null) {
    if (!state || !state.visible) {
      this.bossBarWrap.style.display = "none";
      return;
    }
    this.bossBarWrap.style.display = "block";
    const pct = Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100));
    this.bossNameEl.innerHTML = `<span>${state.name}</span><span>${state.hp}/${state.maxHp}</span>`;
    this.bossFillEl.style.width = `${pct}%`;
    this.bossArmorEl.textContent = state.statusText;
  }

  public setOverheadLabel(
    id: string,
    worldPos: THREE.Vector3 | null,
    text: string,
    accentHex = "#e0f2fe"
  ) {
    let el = this.overheadLabels.get(id);
    if (!worldPos) {
      if (el) el.style.display = "none";
      return;
    }
    if (!el) {
      el = document.createElement("div");
      el.style.cssText =
        "position:absolute;transform:translate(-50%,-100%);padding:3px 9px;border-radius:999px;background:rgba(15,23,42,0.86);border:1px solid rgba(148,163,184,0.35);font-size:11px;font-weight:700;white-space:nowrap;backdrop-filter:blur(4px);box-shadow:0 4px 14px rgba(0,0,0,0.45);";
      this.labelsLayer.appendChild(el);
      this.overheadLabels.set(id, el);
    }

    this.projVec.copy(worldPos).project(this.camera);
    if (this.projVec.z > 1) {
      el.style.display = "none";
      return;
    }
    const w = this.parentElement.clientWidth || 960;
    const h = this.parentElement.clientHeight || 540;
    const sx = (this.projVec.x * 0.5 + 0.5) * w;
    const sy = (-this.projVec.y * 0.5 + 0.5) * h;

    el.textContent = text;
    el.style.color = accentHex;
    el.style.borderColor = `${accentHex}88`;
    el.style.left = `${sx.toFixed(1)}px`;
    el.style.top = `${sy.toFixed(1)}px`;
    el.style.display = "block";
  }

  public removeOverheadLabel(id: string) {
    const el = this.overheadLabels.get(id);
    if (el) {
      el.remove();
      this.overheadLabels.delete(id);
    }
  }

  public triggerShake(amount = 0.45) {
    if (this.accessibility?.animationIntensity === "minimal") return;
    const scale = this.accessibility?.animationIntensity === "reduced" ? 0.45 : 1;
    this.shakeTrauma = Math.min(1.0, this.shakeTrauma + amount * scale);
  }

  public followPlayer(playerPos: THREE.Vector3, dt: number) {
    const desiredTarget = new THREE.Vector3(
      THREE.MathUtils.clamp(playerPos.x * 0.28, -3.5, 3.5),
      0.8,
      THREE.MathUtils.clamp(playerPos.z * 0.25, -2.0, 2.0)
    );
    this.cameraTarget.lerp(desiredTarget, Math.min(1, dt * 4.5));

    const desiredPos = this.cameraTarget.clone().add(this.baseCameraOffset);

    if (this.shakeTrauma > 0.001) {
      const mag = this.shakeTrauma * this.shakeTrauma * 0.55;
      desiredPos.x += (Math.random() - 0.5) * mag;
      desiredPos.y += (Math.random() - 0.5) * mag;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.6);
    }

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 6));
    this.camera.lookAt(this.cameraTarget);
  }

  public updateAtmosphere(dt: number, elapsed: number) {
    if (this.starPoints && this.accessibility?.animationIntensity !== "minimal") {
      this.starPoints.rotation.y = elapsed * 0.012;
    }
    if (this.ambientMotes && this.motePositions) {
      const count = this.motePositions.length / 3;
      const speed = this.accessibility?.animationIntensity === "minimal" ? 0.15 : 0.55;
      for (let i = 0; i < count; i++) {
        this.motePositions[i * 3 + 1] += dt * speed * (0.6 + (i % 5) * 0.15);
        this.motePositions[i * 3] += Math.sin(elapsed * 1.1 + i) * dt * 0.22;
        if (this.motePositions[i * 3 + 1] > 6.2) {
          this.motePositions[i * 3 + 1] = 0.35;
        }
      }
      this.ambientMotes.geometry.attributes.position.needsUpdate = true;
    }
  }

  public render() {
    if (this.accessibility?.animationIntensity === "minimal") {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  public handleResize() {
    const width = Math.max(320, this.parentElement.clientWidth || 960);
    const height = Math.max(240, this.parentElement.clientHeight || 540);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  public dispose() {
    this.resizeObserver.disconnect();
    this.overheadLabels.clear();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
    this.composer.dispose();
    this.renderer.dispose();
    this.overlayRoot.remove();
  }
}
