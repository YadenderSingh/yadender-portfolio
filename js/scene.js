// Three.js Sunlit Dreamlike Scene: Azure Sky, Fluffy Clouds, Grassy Hill, Wooden Chair, Retro CRT TV
import { buildCrittersAndProps } from "./critters.js";

function createWoodTexture(THREE) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#b9844c";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal oak grain bands
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin(y * 0.09) * 14 + Math.cos(y * 0.03) * 10;
    const tone = Math.floor(158 + wave + (Math.random() - 0.5) * 14);
    ctx.fillStyle = `rgb(${tone + 26}, ${tone - 18}, ${Math.max(40, tone - 66)})`;
    ctx.fillRect(0, y, 512, 2);
  }
  // Subtle wood knots
  ctx.strokeStyle = "rgba(88, 52, 22, 0.24)";
  ctx.lineWidth = 3;
  [
    [130, 140, 26],
    [370, 320, 22]
  ].forEach(([kx, ky, r]) => {
    ctx.beginPath();
    ctx.ellipse(kx, ky, r * 2.1, r * 0.72, 0.05, 0, Math.PI * 2);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createGrassGroundTexture(THREE) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#3f6e22";
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 92 + Math.floor(Math.random() * 76);
    const r = 46 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgba(${r}, ${g}, 26, 0.55)`;
    ctx.fillRect(x, y, 3, 7);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createStickyNoteTexture(THREE, bgColor, lines, smile = true) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle adhesive shade near top edge
  const topShade = ctx.createLinearGradient(0, 0, 0, 38);
  topShade.addColorStop(0, "rgba(0,0,0,0.09)");
  topShade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 256, 38);

  // Handwritten engineering marker text
  ctx.fillStyle = "#222923";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, idx) => {
    ctx.font = idx === 0 ? "bold 28px 'Trebuchet MS', sans-serif" : "bold 24px 'Trebuchet MS', sans-serif";
    ctx.fillText(line, 128, 86 + idx * 42);
  });

  if (smile) {
    ctx.strokeStyle = "#222923";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(128, 196, 16, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#222923";
    ctx.beginPath();
    ctx.arc(120, 186, 3, 0, Math.PI * 2);
    ctx.arc(136, 186, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBadgeTexture(THREE, text) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e05848";
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = "#f9d6c8";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 96);
  ctx.fillStyle = "#fff8f2";
  ctx.font = "bold 46px 'SFMono-Regular', Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBgWordTexture(THREE, word) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 320;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);

  ctx.font = "800 164px 'Arial Narrow', 'Impact', 'Helvetica Neue', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Subtle dark-blue drop shadow so watermark stays readable over bright white clouds & sky
  ctx.save();
  ctx.shadowColor = "rgba(6, 28, 66, 0.44)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "rgba(232, 246, 255, 0.34)";
  ctx.fillText(word, c.width / 2, c.height / 2 + 4);
  ctx.restore();

  // Crisp subtle dark-navy edge outline for clean architectural contrast
  ctx.strokeStyle = "rgba(10, 42, 92, 0.38)";
  ctx.lineWidth = 4;
  ctx.strokeText(word, c.width / 2, c.height / 2 + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoundedBox(THREE, w, h, d, radius = 0.18, bevel = 0.08) {
  const hw = w / 2 - radius;
  const hh = h / 2 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -h / 2);
  shape.lineTo(hw, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
  shape.lineTo(w / 2, hh);
  shape.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  shape.lineTo(-hw, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
  shape.lineTo(-w / 2, -hh);
  shape.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10
  });
  geo.center();
  return geo;
}

export function isWebGLAvailable() {
  try {
    const testCanvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (testCanvas.getContext("webgl2") || testCanvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export async function createPortfolioScene({
  container,
  crtScreen,
  onToast,
  onHoverChange,
  onSelectChannel,
  onPowerToggle,
  onCycleChannel,
  onZoomChange
}) {
  const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js");

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x7cbef0, 0.015);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 120);
  const overviewTarget = new THREE.Vector3(0, 0.64, 0);
  const lookTarget = overviewTarget.clone();

  // Sky gradient dome (vibrant azure matching reference image!)
  const skyGeo = new THREE.SphereGeometry(52, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x0c59bd) },
      midColor: { value: new THREE.Color(0x2884df) },
      horizonColor: { value: new THREE.Color(0x9bd0f7) },
      sunDir: { value: new THREE.Vector3(-0.48, 0.52, -0.7).normalize() }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 1.15 + 0.15, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.42, h));
        col = mix(col, topColor, smoothstep(0.38, 0.95, h));
        float sunGlow = pow(max(dot(dir, sunDir), 0.0), 10.0);
        col += vec3(1.0, 0.92, 0.72) * sunGlow * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Sunlit Lighting Rig (golden key sun + crisp azure hemisphere + gentle rim)
  const hemiLight = new THREE.HemisphereLight(0xaad8ff, 0x3b6e24, 1.15);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0cc, 2.35);
  sunLight.position.set(-5.8, 8.6, 5.4);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 26;
  const sd = 6.5;
  sunLight.shadow.camera.left = -sd;
  sunLight.shadow.camera.right = sd;
  sunLight.shadow.camera.top = sd;
  sunLight.shadow.camera.bottom = -sd;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x9be0ff, 0.85);
  rimLight.position.set(5.5, 3.8, -5.0);
  scene.add(rimLight);

  // Fluffy drifting clouds (instanced spheres grouped into soft cumulus clusters)
  const cloudGroup = new THREE.Group();
  const cloudGeo = new THREE.SphereGeometry(1, 12, 10);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1.0,
    metalness: 0,
    emissive: 0xe6f4ff,
    emissiveIntensity: 0.48,
    transparent: true,
    opacity: 0.86
  });
  const cloudClusters = [
    { x: 9.2, y: 4.8, z: -15.5, s: 1.4, speed: 0.11 },
    { x: 9.4, y: 0.1, z: -13.5, s: 1.15, speed: 0.09 },
    { x: -9.2, y: -0.4, z: -13.5, s: 1.35, speed: 0.08 },
    { x: -8.6, y: 5.0, z: -16.5, s: 1.25, speed: 0.07 },
    { x: 0.6, y: 6.8, z: -20.0, s: 1.45, speed: 0.06 }
  ];
  const puffs = [];
  cloudClusters.forEach((cl) => {
    for (let i = 0; i < 6; i++) {
      const px = (i - 2.5) * 0.72 * cl.s + (Math.random() - 0.5) * 0.35;
      const py = Math.sin(i * 1.1) * 0.34 * cl.s;
      const pz = (Math.random() - 0.5) * 0.6;
      const sc = (0.72 + Math.random() * 0.62) * cl.s;
      puffs.push({ baseX: cl.x + px, y: cl.y + py, z: cl.z + pz, s: sc, speed: cl.speed, phase: Math.random() * 6.28 });
    }
  });
  const cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, puffs.length);
  const dummy = new THREE.Object3D();
  scene.add(cloudGroup);
  cloudGroup.add(cloudMesh);

  // Architectural translucent watermark split cleanly across left & right open sky margins
  const bgWordGeo = new THREE.PlaneGeometry(3.85, 1.22);
  const leftWordMat = new THREE.MeshBasicMaterial({
    map: createBgWordTexture(THREE, "SOFTWARE"),
    transparent: true,
    depthWrite: false
  });
  const leftWord = new THREE.Mesh(bgWordGeo, leftWordMat);
  leftWord.visible = false; // YADENDER_WATERMARK_OFF
  leftWord.position.set(-3.62, 1.85, -2.55);
  leftWord.rotation.y = 0.08;
  scene.add(leftWord);

  const rightWordMat = new THREE.MeshBasicMaterial({
    map: createBgWordTexture(THREE, "ENGINEER"),
    transparent: true,
    depthWrite: false
  });
  const rightWord = new THREE.Mesh(bgWordGeo, rightWordMat);
  rightWord.visible = false; // YADENDER_WATERMARK_OFF
  rightWord.position.set(3.62, 1.85, -2.55);
  rightWord.rotation.y = -0.08;
  scene.add(rightWord);

  // Hill height function shared by stool, grass, flowers, and critters!
  function getHillY(x, z) {
    const r2 = x * x * 0.072 + z * z * 0.095;
    return -0.58 - r2 * 0.92 + Math.sin(x * 0.6) * 0.03 + Math.cos(z * 0.55) * 0.03;
  }

  // Lush grassy hill dome
  const hillGeo = new THREE.PlaneGeometry(18, 16, 48, 42);
  hillGeo.rotateX(-Math.PI / 2);
  const posAttr = hillGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, getHillY(x, z));
  }
  hillGeo.computeVertexNormals();
  const hillMat = new THREE.MeshStandardMaterial({
    map: createGrassGroundTexture(THREE),
    color: 0x5f9c2e,
    roughness: 0.92,
    metalness: 0.02
  });
  const hillMesh = new THREE.Mesh(hillGeo, hillMat);
  hillMesh.receiveShadow = true;
  scene.add(hillMesh);

  // Dense swaying instanced grass blades (1,800 fine wispy blades)
  const grassCount = 1800;
  const bladeGeo = new THREE.ConeGeometry(0.021, 0.34, 3);
  bladeGeo.translate(0, 0.17, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02
  });
  const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  const grassData = [];
  const tempColor = new THREE.Color();

  for (let i = 0; i < grassCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = 0.25 + Math.pow(Math.random(), 0.72) * 5.6;
    const gx = Math.cos(angle) * rad * 1.15;
    const gz = Math.sin(angle) * rad * 0.88;
    const gy = getHillY(gx, gz) - 0.03;
    const sc = 0.55 + Math.random() * 0.95;
    const rotY = Math.random() * Math.PI;
    const lean = (Math.random() - 0.5) * 0.34;
    grassData.push({ gx, gy, gz, sc, rotY, lean, phase: Math.random() * Math.PI * 2 });

    // Rich sunlit meadow variation
    tempColor.setHSL(0.22 + (Math.random() - 0.5) * 0.055, 0.62 + Math.random() * 0.2, 0.31 + Math.random() * 0.22);
    grassMesh.setColorAt(i, tempColor);
  }
  grassMesh.instanceColor.needsUpdate = true;
  grassMesh.receiveShadow = true;
  scene.add(grassMesh);

  // Instanced tiny wildflowers (yellow buttercups + white daisies!)
  const flowerCount = 120;
  const flowerGeo = new THREE.DodecahedronGeometry(0.048, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  for (let i = 0; i < flowerCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rad = 0.9 + Math.pow(Math.random(), 0.78) * 4.4;
    const fx = Math.cos(angle) * rad * 1.12;
    const fz = Math.sin(angle) * rad * 0.85;
    const fy = getHillY(fx, fz) + 0.16 + Math.random() * 0.12;
    dummy.position.set(fx, fy, fz);
    dummy.scale.set(1, 0.55, 1);
    dummy.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
    tempColor.setHex(i % 2 === 0 ? 0xffdd38 : 0xfffef7);
    flowerMesh.setColorAt(i, tempColor);
  }
  flowerMesh.instanceMatrix.needsUpdate = true;
  flowerMesh.instanceColor.needsUpdate = true;
  scene.add(flowerMesh);

  // Rustic Honey-Oak Wooden Chair / Stool + Retro CRT TV Assembly
  const heroGroup = new THREE.Group();
  heroGroup.rotation.y = -0.22; // Iconic 3/4 view matching reference!
  scene.add(heroGroup);

  const woodTex = createWoodTexture(THREE);
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.62,
    metalness: 0.04
  });

  // Wooden seat plank
  const seat = new THREE.Mesh(makeRoundedBox(THREE, 2.38, 0.14, 1.56, 0.12, 0.03), woodMat);
  seat.position.set(0, 0.04, 0.02);
  seat.castShadow = true;
  seat.receiveShadow = true;
  heroGroup.add(seat);

  // Four slightly splayed wooden legs planted deep into the grassy hill
  const legGeo = new THREE.CylinderGeometry(0.068, 0.052, 1.15, 10);
  [
    [-0.98, -0.5, 0.62, 0.09, -0.07],
    [0.98, -0.5, 0.62, 0.09, 0.07],
    [-0.96, -0.5, -0.58, -0.08, -0.07],
    [0.96, -0.5, -0.58, -0.08, 0.07]
  ].forEach(([lx, ly, lz, rx, rz]) => {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, ly, lz);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = true;
    heroGroup.add(leg);
  });

  // Low rustic chair backrest posts + rails peeking behind the blue CRT shell
  const postGeo = new THREE.CylinderGeometry(0.058, 0.056, 1.38, 10);
  const postL = new THREE.Mesh(postGeo, woodMat);
  postL.position.set(-0.98, 0.66, -0.68);
  postL.rotation.x = -0.1;
  postL.castShadow = true;
  const postR = postL.clone();
  postR.position.x = 0.98;
  heroGroup.add(postL, postR);

  const railGeo = new THREE.CylinderGeometry(0.042, 0.042, 2.02, 10);
  railGeo.rotateZ(Math.PI / 2);
  const railTop = new THREE.Mesh(railGeo, woodMat);
  railTop.position.set(0, 1.24, -0.74);
  railTop.castShadow = true;
  const railMid = new THREE.Mesh(railGeo, woodMat);
  railMid.position.set(0, 0.78, -0.69);
  railMid.castShadow = true;
  heroGroup.add(railTop, railMid);

  // CRT MONITOR + BASE
  const crtBlueMat = new THREE.MeshStandardMaterial({
    color: 0x5c8ae0,
    roughness: 0.42,
    metalness: 0.08
  });
  const crtBlueDarkMat = new THREE.MeshStandardMaterial({
    color: 0x456fbe,
    roughness: 0.5,
    metalness: 0.1
  });
  const bezelCreamMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f6,
    roughness: 0.36,
    metalness: 0.04
  });
  const recessMat = new THREE.MeshStandardMaterial({
    color: 0x202731,
    roughness: 0.55,
    metalness: 0.12
  });

  // Trapezoidal floppy/cartridge pedestal base
  const baseBody = new THREE.Mesh(makeRoundedBox(THREE, 2.18, 0.34, 1.38, 0.08, 0.045), crtBlueMat);
  baseBody.position.set(0, 0.28, 0.06);
  baseBody.castShadow = true;
  baseBody.receiveShadow = true;
  baseBody.userData.interactive = {
    type: "crt-body",
    label: "Click CRT to zoom in"
  };
  heroGroup.add(baseBody);

  // Subtle recessed floppy/cartridge slot across front of base (pushed cleanly past rounded bevel!)
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x16243d, roughness: 0.75 });
  const floppySlot = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.048, 0.04), slotMat);
  floppySlot.position.set(0, 0.255, 0.798);
  heroGroup.add(floppySlot);

  // Floppy eject button
  const ejectBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.042, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x3b63ab, roughness: 0.4 })
  );
  ejectBtn.position.set(0.66, 0.185, 0.798);
  heroGroup.add(ejectBtn);

  // Iconic coral-red badge on top of the floppy slot
  const badgeTex = createBadgeTexture(THREE, "SHIP CLEAN CODE");
  const badgeMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.125, 0.04),
    new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.35 })
  );
  badgeMesh.position.set(0, 0.385, 0.802);
  heroGroup.add(badgeMesh);

  // Pulsing emerald power status LED on front base
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x3df296,
    emissive: 0x22e882,
    emissiveIntensity: 1.5,
    roughness: 0.2
  });
  const powerLed = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), ledMat);
  powerLed.position.set(0.84, 0.33, 0.808);
  heroGroup.add(powerLed);

  // Blue Rear CRT Shell
  const shellRear = new THREE.Mesh(makeRoundedBox(THREE, 2.02, 1.54, 1.02, 0.22, 0.08), crtBlueMat);
  shellRear.position.set(0, 1.32, -0.04);
  shellRear.castShadow = true;
  shellRear.receiveShadow = true;
  shellRear.userData.interactive = {
    type: "crt-body",
    label: "Click CRT to zoom in"
  };
  heroGroup.add(shellRear);

  // Slightly tapered back hump for authentic retro CRT silhouette
  const shellBack = new THREE.Mesh(makeRoundedBox(THREE, 1.48, 1.12, 0.44, 0.18, 0.06), crtBlueDarkMat);
  shellBack.position.set(0, 1.32, -0.62);
  shellBack.castShadow = true;
  heroGroup.add(shellBack);

  // Creamy off-white front bezel frame
  const bezelFront = new THREE.Mesh(makeRoundedBox(THREE, 1.98, 1.5, 0.2, 0.2, 0.075), bezelCreamMat);
  bezelFront.position.set(0, 1.32, 0.52);
  bezelFront.castShadow = true;
  bezelFront.userData.interactive = {
    type: "crt-body",
    label: "Click CRT to zoom in"
  };
  heroGroup.add(bezelFront);

  // Deep dark charcoal inner bezel recess
  const innerRecess = new THREE.Mesh(makeRoundedBox(THREE, 1.72, 1.24, 0.08, 0.12, 0.03), recessMat);
  innerRecess.position.set(0, 1.32, 0.65);
  heroGroup.add(innerRecess);

  // Live Interactive CRT CanvasTexture Screen Plane (4:3 ratio!)
  const screenTexture = new THREE.CanvasTexture(crtScreen.canvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.minFilter = THREE.LinearFilter;
  screenTexture.magFilter = THREE.LinearFilter;

  const screenMat = new THREE.MeshBasicMaterial({
    map: screenTexture
  });
  const screenGeo = new THREE.PlaneGeometry(1.58, 1.15);
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, 1.32, 0.725);
  screenMesh.userData.interactive = {
    type: "screen",
    label: "CRT Screen · click tabs & labs"
  };
  heroGroup.add(screenMesh);

  // Sticky Notes attached cleanly ON TOP of the creamy bezel (zero z-clipping!)
  const greenNoteTex = createStickyNoteTexture(THREE, "#caf158", ["KEEP BUILDING", "SHIP CLEAN", "CODE"], true);
  const greenNote = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.38, 0.014),
    new THREE.MeshStandardMaterial({ map: greenNoteTex, roughness: 0.75 })
  );
  greenNote.position.set(-0.92, 1.84, 0.752);
  greenNote.rotation.set(-0.04, 0.06, 0.14);
  greenNote.castShadow = true;
  heroGroup.add(greenNote);

  const yellowNoteTex = createStickyNoteTexture(THREE, "#f8d958", ["DEBUG +", "LEARN", "SYSTEMS + AI"], true);
  const yellowNote = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.39, 0.014),
    new THREE.MeshStandardMaterial({ map: yellowNoteTex, roughness: 0.75 })
  );
  yellowNote.position.set(0.95, 0.89, 0.755);
  yellowNote.rotation.set(0.03, 0.08, -0.11);
  yellowNote.castShadow = true;
  heroGroup.add(yellowNote);

  // Tactile Right-Side Physical CRT Controls (Red Power Button + Yellow Rotary Channel Dial!)
  const redBtnBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.125, 0.1, 20),
    new THREE.MeshStandardMaterial({ color: 0xe35252, roughness: 0.32 })
  );
  redBtnBase.rotation.z = -Math.PI / 2;
  redBtnBase.position.set(1.1, 1.66, 0.18);
  redBtnBase.castShadow = true;
  redBtnBase.userData.interactive = {
    type: "power-btn",
    label: "Red Button · Power ON/OFF"
  };
  heroGroup.add(redBtnBase);

  const yellowDialGroup = new THREE.Group();
  yellowDialGroup.position.set(1.1, 1.24, 0.18);
  const dialBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.165, 0.175, 0.11, 24),
    new THREE.MeshStandardMaterial({ color: 0xe6b82e, roughness: 0.36 })
  );
  dialBody.rotation.z = -Math.PI / 2;
  dialBody.castShadow = true;
  yellowDialGroup.add(dialBody);

  const dialNotch = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.032, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x996e08, roughness: 0.5 })
  );
  dialNotch.position.set(0.05, 0.08, 0);
  yellowDialGroup.add(dialNotch);
  heroGroup.add(yellowDialGroup);

  const dialInteractables = [];
  yellowDialGroup.traverse((c) => {
    if (c.isMesh) {
      c.userData.interactive = {
        type: "dial-btn",
        label: "Yellow Dial · Next Channel"
      };
      dialInteractables.push(c);
    }
  });

  // Side decorative vent grooves on right CRT shell
  for (let i = 0; i < 3; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 0.38), slotMat);
    vent.position.set(1.08, 0.8 + i * 0.085, -0.06);
    heroGroup.add(vent);
  }

  // Build critters, orb, skill cubes, books, cassette, and retro mouse
  const critters = buildCrittersAndProps(THREE, {
    getHillY,
    crtGroup: heroGroup,
    onToast,
    onSelectChannel
  });
  scene.add(critters.group);

  const allInteractables = [
    screenMesh,
    bezelFront,
    shellRear,
    baseBody,
    redBtnBase,
    ...dialInteractables,
    ...critters.interactables
  ];

  // Physical button animation targets
  let redPress = 0;
  let dialAngle = 0;
  let dialTargetAngle = 0;

  // Camera overview & zoom-in-to-TV tween state
  const screenWorldCenter = new THREE.Vector3();
  const desiredLookTarget = overviewTarget.clone();
  const camState = {
    zoomed: false,
    azimuth: 0.0,
    targetAzimuth: 0.0,
    elevation: 0.14,
    targetElevation: 0.14,
    distance: 7.9,
    targetDistance: 7.9,
    parallaxX: 0,
    parallaxY: 0,
    dragging: false,
    dragMoved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0
  };

  function getOverviewDistance(w, h) {
    const aspect = w / Math.max(1, h);
    if (aspect < 0.62) return 13.0;
    if (aspect < 0.85) return 11.0;
    if (aspect < 1.15) return 9.3;
    if (aspect < 1.35) return 8.4;
    return 7.9;
  }

  function getZoomDistance(w, h) {
    const aspect = w / Math.max(1, h);
    if (aspect < 0.62) return 5.4;
    if (aspect < 0.85) return 4.3;
    if (aspect < 1.15) return 3.35;
    if (aspect < 1.35) return 2.95;
    return 2.75;
  }

  function adjustDistanceForViewport(w, h, snap = false) {
    if (camState.zoomed) {
      camState.targetDistance = getZoomDistance(w, h);
      camState.targetAzimuth = heroGroup.rotation.y;
      camState.targetElevation = 0.015;
    } else {
      camState.targetDistance = getOverviewDistance(w, h);
    }
    if (snap) {
      camState.distance = camState.targetDistance;
      camState.azimuth = camState.targetAzimuth;
      camState.elevation = camState.targetElevation;
    }
  }
  adjustDistanceForViewport(width, height, true);

  function setZoomed(nextZoomed) {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const changed = camState.zoomed !== nextZoomed;
    camState.zoomed = nextZoomed;

    if (nextZoomed) {
      heroGroup.updateWorldMatrix(true, true);
      screenMesh.getWorldPosition(screenWorldCenter);
      desiredLookTarget.copy(screenWorldCenter);
      camState.targetAzimuth = heroGroup.rotation.y;
      camState.targetElevation = 0.015;
      camState.targetDistance = getZoomDistance(w, h);
    } else {
      desiredLookTarget.copy(overviewTarget);
      camState.targetAzimuth = 0;
      camState.targetElevation = 0.14;
      camState.targetDistance = getOverviewDistance(w, h);
    }
    if (changed && onZoomChange) {
      onZoomChange(nextZoomed);
    }
  }

  const raycaster = new THREE.Raycaster();
function getInteractiveMeta(obj) {
  let cur = obj;
  while (cur) {
    if (cur.userData && cur.userData.interactive) return cur.userData.interactive;
    cur = cur.parent;
  }
  return null;
}
  const pointerNdc = new THREE.Vector2();

  function updatePointerNdc(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  let hoveredObj = null;

  function onPointerDown(e) {
    camState.dragging = true;
    camState.dragMoved = false;
    camState.startX = e.clientX;
    camState.startY = e.clientY;
    camState.lastX = e.clientX;
    camState.lastY = e.clientY;
  }

  function onPointerMove(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    camState.parallaxX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.22;
    camState.parallaxY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.14;

    if (camState.dragging) {
      const dx = e.clientX - camState.lastX;
      const dy = e.clientY - camState.lastY;
      if (Math.hypot(e.clientX - camState.startX, e.clientY - camState.startY) > 6) {
        camState.dragMoved = true;
      }
      const maxAz = camState.zoomed ? 0.16 : 0.62;
      const centerAz = camState.zoomed ? heroGroup.rotation.y : 0;
      const minEl = camState.zoomed ? -0.1 : -0.06;
      const maxEl = camState.zoomed ? 0.16 : 0.42;
      camState.targetAzimuth = Math.max(centerAz - maxAz, Math.min(centerAz + maxAz, camState.targetAzimuth - dx * 0.0042));
      camState.targetElevation = Math.max(minEl, Math.min(maxEl, camState.targetElevation + dy * 0.0036));
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      onHoverChange(null, e.clientX, e.clientY);
      return;
    }

    updatePointerNdc(e.clientX, e.clientY);
    scene.updateMatrixWorld(true);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(allInteractables, true);

    if (hits.length > 0) {
      const hit = hits[0];
      const meta = getInteractiveMeta(hit.object);

      if (hoveredObj && hoveredObj !== meta && hoveredObj.onHover) {
        hoveredObj.onHover(false);
      }
      hoveredObj = meta;
      if (meta && meta.onHover) meta.onHover(true);

      if (meta && meta.type === "screen" && hit.uv) {
        const subLabel = crtScreen.handlePointerMove(hit.uv.x, 1 - hit.uv.y);
        renderer.domElement.style.cursor = subLabel ? "pointer" : "grab";
        onHoverChange(subLabel, e.clientX, e.clientY);
      } else {
        crtScreen.handlePointerMove(-1, -1);
        renderer.domElement.style.cursor = "pointer";
        onHoverChange(meta ? meta.label : null, e.clientX, e.clientY);
      }
    } else {
      if (hoveredObj && hoveredObj.onHover) hoveredObj.onHover(false);
      hoveredObj = null;
      crtScreen.handlePointerMove(-1, -1);
      renderer.domElement.style.cursor = camState.dragging ? "grabbing" : "grab";
      onHoverChange(null, e.clientX, e.clientY);
    }
  }

  function onPointerUp(e) {
    const wasClick = camState.dragging && !camState.dragMoved;
    camState.dragging = false;

    if (!wasClick) return;
    updatePointerNdc(e.clientX, e.clientY);
    scene.updateMatrixWorld(true);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(allInteractables, true);
    if (!hits.length) {
      // Clicking empty sky outside TV smoothly returns to hill overview
      if (camState.zoomed) setZoomed(false);
      return;
    }

    const hit = hits[0];
    const meta = getInteractiveMeta(hit.object);
    if (!meta) return;

    if (meta.type === "screen" && hit.uv) {
      crtScreen.handlePointerClick(hit.uv.x, 1 - hit.uv.y);
      if (!camState.zoomed) setZoomed(true);
    } else if (meta.type === "crt-body") {
      setZoomed(true);
    } else if (meta.type === "power-btn") {
      redPress = 1;
      onPowerToggle();
    } else if (meta.type === "dial-btn") {
      dialTargetAngle += (Math.PI * 2) / 7;
      setZoomed(true);
      onCycleChannel(1);
    } else if (meta.onClick) {
      meta.onClick();
    }
  }

  function onWheel(e) {
    const minDist = camState.zoomed ? 2.2 : 5.4;
    const maxDist = camState.zoomed ? 5.8 : 13.5;
    camState.targetDistance = Math.max(minDist, Math.min(maxDist, camState.targetDistance + e.deltaY * 0.004));
  }

  const dom = renderer.domElement;
  dom.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  dom.addEventListener("wheel", onWheel, { passive: true });

  function onResize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    adjustDistanceForViewport(w, h);
  }
  window.addEventListener("resize", onResize);

  let rafId = null;
  let lastTime = performance.now();
  let elapsed = 0;

  function animate(now) {
    if (document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    // Update CRT canvas texture only when dirty
    if (crtScreen.state && crtScreen.state.channel === "music") {
      crtScreen.dirty = true;
      crtScreen.renderFrame(dt);
      screenTexture.needsUpdate = true;
    } else {
      const screenUpdated = crtScreen.renderFrame(dt);
      if (screenUpdated) screenTexture.needsUpdate = true;
    }

    // Power LED pulse
    ledMat.emissiveIntensity = crtScreen.state.powered ? 1.15 + Math.sin(elapsed * 3.4) * 0.45 : 0.08;
    ledMat.color.setHex(crtScreen.state.powered ? 0x3df296 : 0x5c2b2b);

    // Tactile side buttons spring animation
    if (redPress > 0) redPress = Math.max(0, redPress - dt * 5);
    redBtnBase.position.x = 1.1 - redPress * 0.055;
    dialAngle += (dialTargetAngle - dialAngle) * Math.min(1, dt * 10);
    yellowDialGroup.rotation.x = dialAngle;

    // Smooth camera orbit + gentle mouse parallax + smooth lookTarget tween
    const lerpRate = Math.min(1, dt * 6.5);
    const pScale = camState.zoomed ? 0.08 : 0.32;
    camState.azimuth += (camState.targetAzimuth + camState.parallaxX * pScale - camState.azimuth) * lerpRate;
    camState.elevation += (camState.targetElevation + camState.parallaxY * pScale * 0.7 - camState.elevation) * lerpRate;
    camState.distance += (camState.targetDistance - camState.distance) * lerpRate;
    lookTarget.lerp(desiredLookTarget, lerpRate);

    const cx = lookTarget.x + Math.sin(camState.azimuth) * Math.cos(camState.elevation) * camState.distance;
    const cy = lookTarget.y + Math.sin(camState.elevation) * camState.distance;
    const cz = lookTarget.z + Math.cos(camState.azimuth) * Math.cos(camState.elevation) * camState.distance;
    if (typeof window !== "undefined" && window.__yadenderLanding !== false) {
      heroGroup.visible = false;
      // YL_HIDE_3D_WATERMARK_ROBUST
      scene.traverse((o) => {
        if (!o) return;
        const nm = ((o.name || "") + " " + (o.userData && (o.userData.type || o.userData.label || o.userData.name) || "")).toLowerCase();
        if (/watermark|bg[-_ ]?text|giant|software|engineer|backdrop[-_ ]?text/.test(nm)) {
          o.visible = false;
        }
        if (o.isSprite && o.scale && (o.scale.x > 2.5 || o.scale.y > 1.0)) {
          // huge floating word sprites behind the scene
          if (!o.userData || !o.userData.isDogBubble) o.visible = false;
        }
      });
      scene.traverse((o) => { if (o && o.userData && (o.userData.watermark || o.userData.bgText || o.name === 'watermark')) o.visible = false; }); // YL_HIDE_3D_BG_TEXT
      const lx = Math.sin(elapsed * 0.28) * 0.20;
      const ly = 0.86 + Math.sin(elapsed * 0.5) * 0.025;
      const lz = 5.15;
      camera.position.lerp(new THREE.Vector3(lx, ly, lz), Math.min(1, dt * 3.0));
      camera.lookAt(0, 0.12, 1.45);
    } else {
      heroGroup.visible = true;
      camera.position.set(cx, cy, cz);
      camera.lookAt(lookTarget);
    }

    // Animate drifting fluffy clouds
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const drift = ((p.baseX + elapsed * p.speed + 14) % 28) - 14;
      dummy.position.set(drift, p.y + Math.sin(elapsed * 0.45 + p.phase) * 0.08, p.z);
      dummy.scale.set(p.s * 1.18, p.s * 0.8, p.s * 0.9);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      cloudMesh.setMatrixAt(i, dummy.matrix);
    }
    cloudMesh.instanceMatrix.needsUpdate = true;

    // Swaying meadow grass blades
    for (let i = 0; i < grassCount; i++) {
      const g = grassData[i];
      const sway = Math.sin(elapsed * 1.9 + g.gx * 0.55 + g.phase) * 0.14;
      dummy.position.set(g.gx, g.gy, g.gz);
      dummy.rotation.set(g.lean + sway, g.rotY, sway * 0.5);
      dummy.scale.set(1, g.sc, 1);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
    }
    grassMesh.instanceMatrix.needsUpdate = true;

    // Update critters, glowing skill cubes, orb, and particles
    critters.update(elapsed, dt);

    renderer.render(scene, camera);
  }

  function onVisibilityChange() {
    if (!document.hidden && rafId === null) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(animate);
    }
  }
  document.addEventListener("visibilitychange", onVisibilityChange);

  rafId = requestAnimationFrame(animate);

  return {
    zoomToScreen: () => setZoomed(true),
    zoomOut: () => setZoomed(false),
    toggleZoom: () => setZoomed(!camState.zoomed),
    isZoomed: () => camState.zoomed,
    triggerDialSpin: () => {
      dialTargetAngle += (Math.PI * 2) / 7;
    },
    triggerRedPress: () => {
      redPress = 1;
    },
    resetCamera: () => {
      setZoomed(false);
    },
    dispose: () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    }
  };
}
