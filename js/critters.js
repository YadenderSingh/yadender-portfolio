// Procedural Stylized Critters & Interactive Props (Birds, Cat, Dog, Skill Cubes, Retro Props)
import { BIRD_TIPS, CAT_TIPS, DOG_BADGES } from "./data.js";

function makeLabelTexture(text, bg, fg, accent = "#ffffff") {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 220, 220);

  ctx.fillStyle = fg;
  ctx.font = "bold 76px 'SFMono-Regular', Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 134);

  return c;
}

function makeBookCoverTexture(title, bg, stripe) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 0, 28, 64);
  ctx.fillRect(228, 0, 28, 64);
  ctx.fillStyle = "#fffdf5";
  ctx.font = "bold 28px 'SFMono-Regular', Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 128, 34);
  return c;
}

function makeCassetteTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#263242";
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = "#f8d958";
  ctx.fillRect(16, 18, 224, 96);
  ctx.fillStyle = "#c93836";
  ctx.fillRect(16, 86, 224, 28);
  ctx.fillStyle = "#173454";
  ctx.font = "bold 24px 'SFMono-Regular', Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.fillText("NLP · 90%", 128, 46);
  // Dual spools
  ctx.fillStyle = "#18212c";
  ctx.beginPath();
  ctx.arc(84, 72, 16, 0, Math.PI * 2);
  ctx.arc(172, 72, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e5eef7";
  ctx.beginPath();
  ctx.arc(84, 72, 7, 0, Math.PI * 2);
  ctx.arc(172, 72, 7, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

export function buildCrittersAndProps(THREE, { getHillY, crtGroup, onToast, onSelectChannel }) {
  const group = new THREE.Group();
  const interactables = [];
  const animatedBirds = [];
  const sparkPool = [];
  const cubeItems = [];

  let birdTipIdx = 0;
  let catTipIdx = 0;
  let dogBadgeIdx = 0;

  function registerInteractive(rootObj, meta) {
    rootObj.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactive = meta;
        interactables.push(child);
      }
    });
  }

  // Tiny cheerful particle burst when clicking critters/orb
  const sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
  function spawnSparks(worldPos, colorHex = 0xf8d958, count = 8) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.position.copy(worldPos);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.1 + Math.random() * 1.1;
      const vel = new THREE.Vector3(Math.cos(angle) * speed, 1.4 + Math.random() * 1.2, Math.sin(angle) * speed);
      group.add(mesh);
      sparkPool.push({ mesh, vel, life: 0, maxLife: 0.75 + Math.random() * 0.3 });
    }
  }

  // Helper to build a cute stylized low-poly bird
  function createBird(bodyColor, bellyColor, wingColor, scale = 1) {
    const bird = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.65 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: bellyColor, roughness: 0.75 });
    const wingMat = new THREE.MeshStandardMaterial({ color: wingColor, roughness: 0.6 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.25 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0xc2712c, roughness: 0.7 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bodyMat);
    body.scale.set(0.95, 0.9, 1.22);
    body.castShadow = true;
    bird.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), bellyMat);
    belly.position.set(0, -0.04, 0.05);
    belly.scale.set(0.85, 0.78, 1.0);
    bird.add(belly);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), bodyMat);
    head.position.set(0, 0.13, 0.12);
    head.castShadow = true;
    bird.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, 6), beakMat);
    beak.rotation.x = Math.PI * 0.52;
    beak.position.set(0, 0.12, 0.255);
    bird.add(beak);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    eyeL.position.set(-0.055, 0.16, 0.2);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.055;
    bird.add(eyeL, eyeR);

    // Wings with pivot groups for flapping
    const wingLPivot = new THREE.Group();
    wingLPivot.position.set(-0.13, 0.04, 0);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.18), wingMat);
    wingL.position.set(-0.08, 0, -0.02);
    wingLPivot.add(wingL);
    bird.add(wingLPivot);

    const wingRPivot = new THREE.Group();
    wingRPivot.position.set(0.13, 0.04, 0);
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.18), wingMat);
    wingR.position.set(0.08, 0, -0.02);
    wingRPivot.add(wingR);
    bird.add(wingRPivot);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.16), wingMat);
    tail.position.set(0, 0.02, -0.22);
    tail.rotation.x = 0.28;
    bird.add(tail);

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5), legMat);
    legL.position.set(-0.05, -0.17, 0.01);
    const legR = legL.clone();
    legR.position.x = 0.05;
    bird.add(legL, legR);

    bird.scale.setScalar(scale);
    return { bird, head, wingLPivot, wingRPivot };
  }

  // 1a. Perched bird right on top-right corner of the CRT monitor bezel!
  const perched = createBird(0x52a4e8, 0xfff8e6, 0x2f6cb0, 0.96);
  perched.bird.position.set(0.82, 2.13, 0.34);
  perched.bird.rotation.y = -0.35;
  crtGroup.add(perched.bird);

  const perchedState = {
    ...perched,
    mode: "perch",
    baseY: 2.13,
    phase: 0.4,
    chirpTimer: 0
  };
  animatedBirds.push(perchedState);
  registerInteractive(perched.bird, {
    type: "bird",
    label: "Chirp! Click for engineering tip",
    onClick: () => {
      perchedState.chirpTimer = 1.0;
      const wp = new THREE.Vector3();
      perched.bird.getWorldPosition(wp);
      wp.y += 0.2;
      spawnSparks(wp, 0xc9f05e, 9);
      const tip = BIRD_TIPS[birdTipIdx % BIRD_TIPS.length];
      birdTipIdx += 1;
      onToast(tip, "bird");
    }
  });

  // 1b. Two ground birds hopping & pecking near the wooden stool legs (safely above bottom dock)
  const groundConfigs = [
    { x: -1.66, z: 0.72, body: 0xf7b742, belly: 0xfff9e6, wing: 0xd9822b, rot: 0.72, scale: 0.94 },
    { x: 1.56, z: 0.68, body: 0x74b9ed, belly: 0xf3f9ff, wing: 0x3b78b8, rot: -0.95, scale: 0.88 }
  ];
  groundConfigs.forEach((cfg, idx) => {
    const b = createBird(cfg.body, cfg.belly, cfg.wing, cfg.scale);
    const groundY = getHillY(cfg.x, cfg.z) + 0.19;
    b.bird.position.set(cfg.x, groundY, cfg.z);
    b.bird.rotation.y = cfg.rot;
    group.add(b.bird);
    const state = {
      ...b,
      mode: "ground",
      baseX: cfg.x,
      baseY: groundY,
      baseZ: cfg.z,
      baseRot: cfg.rot,
      phase: idx * 2.1,
      chirpTimer: 0
    };
    animatedBirds.push(state);
    registerInteractive(b.bird, {
      type: "bird",
      label: "Hoppy bird · click for a tip!",
      onClick: () => {
        state.chirpTimer = 0.95;
        const wp = b.bird.position.clone().add(new THREE.Vector3(0, 0.25, 0));
        spawnSparks(wp, 0xf8d958, 8);
        const tip = BIRD_TIPS[birdTipIdx % BIRD_TIPS.length];
        birdTipIdx += 1;
        onToast(tip, "bird");
      }
    });
  });

  // 1c. Two sky birds gliding inside safe sky bounds (never clipping top header/edges)
  const skyConfigs = [
    { rx: 4.1, rz: 2.1, cy: 2.95, cz: -3.2, speed: 0.36, offset: 0.4, body: 0xffffff, wing: 0xdceeff, scale: 1.05 },
    { rx: 4.7, rz: 1.9, cy: 2.55, cz: -4.1, speed: -0.29, offset: 2.9, body: 0xfff5e0, wing: 0xe2e8f0, scale: 0.96 }
  ];
  skyConfigs.forEach((cfg) => {
    const b = createBird(cfg.body, 0xffffff, cfg.wing, cfg.scale);
    group.add(b.bird);
    const state = {
      ...b,
      mode: "sky",
      ...cfg,
      phase: cfg.offset,
      chirpTimer: 0
    };
    animatedBirds.push(state);
    registerInteractive(b.bird, {
      type: "bird",
      label: "Sky glider · click for a tip!",
      onClick: () => {
        state.chirpTimer = 0.8;
        spawnSparks(b.bird.position.clone(), 0xffffff, 7);
        const tip = BIRD_TIPS[birdTipIdx % BIRD_TIPS.length];
        birdTipIdx += 1;
        onToast(tip, "bird");
      }
    });
  });

  // 2. Stylized curled sleeping Cat beside the front-left stool leg
  const catGroup = new THREE.Group();
  const catFur = new THREE.MeshStandardMaterial({ color: 0xea8c3c, roughness: 0.72 });
  const catCream = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.78 });
  const catDark = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.25 });
  const catPink = new THREE.MeshStandardMaterial({ color: 0xff8fa3, roughness: 0.55 });

  // Upright cat body with chest
  const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), catFur);
  catBody.scale.set(0.98, 0.82, 1.28);
  catBody.position.set(0, 0.31, 0);
  catBody.castShadow = true;
  catGroup.add(catBody);

  const catBelly = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), catCream);
  catBelly.scale.set(0.86, 0.78, 1.0);
  catBelly.position.set(0, 0.27, 0.13);
  catGroup.add(catBelly);

  // 4 legs with paws
  const catLegs = [];
  const legCoords = [
    [-0.115, 0.16], [0.115, 0.16],
    [-0.125, -0.16], [0.125, -0.16]
  ];
  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.20, 10), catFur);
    leg.position.set(lx, 0.105, lz);
    leg.castShadow = true;
    catGroup.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), catCream);
    paw.scale.set(1.0, 0.65, 1.15);
    paw.position.set(lx, 0.025, lz + 0.015);
    catGroup.add(paw);
    catLegs.push({ leg, paw, baseY: leg.position.y });
  }

  // Head pivot + cute face
  const catHeadPivot = new THREE.Group();
  catHeadPivot.position.set(0, 0.50, 0.22);
  catGroup.add(catHeadPivot);

  const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), catFur);
  catHead.scale.set(1.05, 0.95, 0.98);
  catHead.castShadow = true;
  catHeadPivot.add(catHead);

  const catMuzzle = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), catCream);
  catMuzzle.scale.set(1.15, 0.72, 0.85);
  catMuzzle.position.set(0, -0.035, 0.135);
  catHeadPivot.add(catMuzzle);

  const catNose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), catPink);
  catNose.scale.set(1.15, 0.85, 0.9);
  catNose.position.set(0, -0.012, 0.21);
  catHeadPivot.add(catNose);

  // Eyes + highlights
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), catDark);
    eye.position.set(sx * 0.068, 0.025, 0.145);
    catHeadPivot.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(sx * 0.06, 0.038, 0.17);
    catHeadPivot.add(glint);
  }

  // Ears (cones with pink inner)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.13, 4), catFur);
    ear.position.set(sx * 0.095, 0.165, -0.01);
    ear.rotation.y = Math.PI / 4;
    ear.rotation.z = sx * -0.18;
    catHeadPivot.add(ear);
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.085, 4), catPink);
    innerEar.position.set(sx * 0.095, 0.16, 0.008);
    innerEar.rotation.y = Math.PI / 4;
    innerEar.rotation.z = sx * -0.18;
    catHeadPivot.add(innerEar);
  }

  // Tail pivot
  const catTailPivot = new THREE.Group();
  catTailPivot.position.set(0, 0.32, -0.24);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.34, 8), catFur);
  tailMesh.position.set(0, 0.16, -0.06);
  tailMesh.rotation.x = -0.45;
  tailMesh.castShadow = true;
  catTailPivot.add(tailMesh);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), catCream);
  tailTip.position.set(0, 0.31, -0.14);
  catTailPivot.add(tailTip);
  catGroup.add(catTailPivot);

  // Place cat on left side of hill lineup
  const catX = -0.95;
  const catZ = 1.52;
  const catY = getHillY(catX, catZ);
  catGroup.position.set(catX, catY, catZ);
  catGroup.rotation.y = 0.38;
  group.add(catGroup);

  const catState = { hover: false, wakeTimer: 0 };
  registerInteractive(catGroup, {
    type: "cat",
    label: "Mochi the Cat · click to say hi!",
    onHover: (h) => { catState.hover = h; },
    onClick: () => {
      catState.wakeTimer = 2.4;
      const tip = CAT_TIPS[catTipIdx % CAT_TIPS.length];
      catTipIdx += 1;
      onToast(tip, "cat");
    }
  });

  // 3. Friendly low-poly golden Dog near front-right slope + glowing Project Orb!
  const dogGroup = new THREE.Group();
  const dogFur = new THREE.MeshStandardMaterial({ color: 0xe3b365, roughness: 0.72 });
  const dogCream = new THREE.MeshStandardMaterial({ color: 0xfff3db, roughness: 0.8 });
  const dogCollar = new THREE.MeshStandardMaterial({ color: 0xd94442, roughness: 0.45 });
  const dogDark = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.25 });

  const dogTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.5), dogFur);
  dogTorso.position.set(0, 0.3, 0);
  dogTorso.castShadow = true;
  dogGroup.add(dogTorso);

  const dogChest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.18), dogCream);
  dogChest.position.set(0, 0.27, 0.18);
  dogGroup.add(dogChest);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.028, 8, 16), dogCollar);
  collar.position.set(0, 0.4, 0.17);
  collar.rotation.x = Math.PI * 0.42;
  dogGroup.add(collar);

  const dogHead = new THREE.Group();
  dogHead.position.set(0, 0.51, 0.24);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.24), dogFur);
  skull.castShadow = true;
  dogHead.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), dogCream);
  snout.position.set(0, -0.04, 0.15);
  dogHead.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), dogDark);
  nose.position.set(0, -0.01, 0.225);
  dogHead.add(nose);

  const dEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), dogDark);
  dEyeL.position.set(-0.075, 0.04, 0.12);
  const dEyeR = dEyeL.clone();
  dEyeR.position.x = 0.075;
  dogHead.add(dEyeL, dEyeR);

  const dEarL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.1), dogFur);
  dEarL.position.set(-0.14, 0.02, 0.01);
  dEarL.rotation.z = 0.35;
  const dEarR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.1), dogFur);
  dEarR.position.set(0.14, 0.02, 0.01);
  dEarR.rotation.z = -0.35;
  dogHead.add(dEarL, dEarR);
  dogGroup.add(dogHead);

  const dogLegGeo = new THREE.BoxGeometry(0.085, 0.2, 0.085);
  [
    [-0.1, 0.1, 0.17],
    [0.1, 0.1, 0.17],
    [-0.1, 0.1, -0.17],
    [0.1, 0.1, -0.17]
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(dogLegGeo, dogCream);
    leg.position.set(lx, ly, lz);
    leg.castShadow = true;
    dogGroup.add(leg);
  });

  const dogTailPivot = new THREE.Group();
  dogTailPivot.position.set(0, 0.38, -0.25);
  const dogTail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.22), dogFur);
  dogTail.position.set(0, 0.06, -0.1);
  dogTail.rotation.x = 0.58;
  dogTailPivot.add(dogTail);
  dogGroup.add(dogTailPivot);

  const dogX = 0.95;
  const dogZ = 1.52;
  const dogY = getHillY(dogX, dogZ);
  dogGroup.position.set(dogX, dogY, dogZ);
  dogGroup.rotation.y = -0.52;
  group.add(dogGroup);

  // Glowing Project Orb beside the dog (safely above bottom dock)
  const orbX = 2.02;
  const orbZ = 1.18;
  const orbBaseY = getHillY(orbX, orbZ) + 0.16;
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0x5be3ff,
    emissive: 0x1ea7e8,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.92
  });
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), orbMat);
  orb.position.set(orbX, orbBaseY, orbZ);
  orb.castShadow = true;
  group.add(orb);

  const dogState = { hopTimer: 0 };
  const triggerDogFetch = () => {
    dogState.hopTimer = 1.5;
    spawnSparks(orb.position.clone().add(new THREE.Vector3(0, 0.18, 0)), 0x67e8f9, 11);
    const badge = DOG_BADGES[dogBadgeIdx % DOG_BADGES.length];
    dogBadgeIdx += 1;
    onToast(badge, "dog");
  };

  registerInteractive(dogGroup, {
    type: "dog",
    label: "Friendly pup · click to fetch badge!",
    onClick: triggerDogFetch
  });
  registerInteractive(orb, {
    type: "orb",
    label: "Project Orb · click to fetch achievement!",
    onClick: triggerDogFetch
  });

  // 4. Four glowing beveled Skill Cubes resting gracefully on the upper hill crest (clear of bottom dock!)
  const cubeSpecs = [
    { label: "JAVA", x: -2.06, z: 0.22, bg: "#2b6cb0", fg: "#fff8d6", accent: "#f8d958", ch: "rbac" },
    { label: "PY", x: -0.76, z: 1.26, bg: "#1c7c54", fg: "#eafff2", accent: "#c9f05e", ch: "nlp" },
    { label: "SQL", x: 0.64, z: 1.26, bg: "#c93836", fg: "#ffffff", accent: "#ffe394", ch: "projects" },
    { label: "NLP", x: 2.1, z: 0.26, bg: "#4c51bf", fg: "#f3f4ff", accent: "#67e8f9", ch: "recsys" }
  ];

  cubeSpecs.forEach((spec, idx) => {
    const tex = new THREE.CanvasTexture(makeLabelTexture(spec.label, spec.bg, spec.fg, spec.accent));
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.32,
      metalness: 0.08,
      emissive: new THREE.Color(spec.bg),
      emissiveIntensity: 0.28
    });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), mat);
    const cy = getHillY(spec.x, spec.z) + 0.17;
    cube.position.set(spec.x, cy, spec.z);
    cube.rotation.set(0.18, idx * 0.65 - 0.3, 0.08);
    cube.castShadow = true;
    group.add(cube);

    cubeItems.push({ cube, baseY: cy, phase: idx * 1.4, baseEmissive: 0.28, hovered: false });
    registerInteractive(cube, {
      type: "skill",
      label: `${spec.label} Lab · click to load on CRT`,
      onHover: (isOver) => {
        cubeItems[idx].hovered = isOver;
      },
      onClick: () => {
        spawnSparks(cube.position.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xffe066, 7);
        onSelectChannel(spec.ch, `${spec.label} module loaded on CRT!`);
      }
    });
  });

  // 5. Ambient Props: tiny stack of engineering books + cassette tape + retro mouse
  const bookStack = new THREE.Group();
  const bookConfigs = [
    { label: "JAVA", bg: "#c93836", stripe: "#f8d958", w: 0.56, d: 0.38, h: 0.11, rot: 0.12 },
    { label: "SQL", bg: "#20558c", stripe: "#7ad6f5", w: 0.52, d: 0.36, h: 0.1, rot: -0.08 },
    { label: "ML", bg: "#217a53", stripe: "#c9f05e", w: 0.48, d: 0.34, h: 0.095, rot: 0.22 }
  ];
  let stackY = 0;
  bookConfigs.forEach((bk) => {
    const coverTex = new THREE.CanvasTexture(makeBookCoverTexture(bk.label, bk.bg, bk.stripe));
    coverTex.colorSpace = THREE.SRGBColorSpace;
    const coverMat = new THREE.MeshStandardMaterial({ color: bk.bg, roughness: 0.65 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e1, roughness: 0.85 });
    const spineMat = new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.6 });
    const book = new THREE.Mesh(new THREE.BoxGeometry(bk.w, bk.h, bk.d), [
      pageMat,
      pageMat,
      coverMat,
      coverMat,
      spineMat,
      coverMat
    ]);
    book.position.set(0, stackY + bk.h / 2, 0);
    book.rotation.y = bk.rot;
    book.castShadow = true;
    bookStack.add(book);
    stackY += bk.h;
  });
  const bx = -1.72;
  const bz = -0.32;
  bookStack.position.set(bx, getHillY(bx, bz) - 0.01, bz);
  bookStack.rotation.y = 0.42;
  group.add(bookStack);
  registerInteractive(bookStack, {
    type: "prop",
    label: "Core Books · click to view Projects",
    onClick: () => onSelectChannel("projects", "Opened Engineering Projects on CRT!")
  });

  // Retro cassette leaning against books
  const cassTex = new THREE.CanvasTexture(makeCassetteTexture());
  cassTex.colorSpace = THREE.SRGBColorSpace;
  const cassette = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.2, 0.045),
    new THREE.MeshStandardMaterial({ map: cassTex, roughness: 0.5 })
  );
  cassette.position.set(bx + 0.3, getHillY(bx + 0.3, bz + 0.2) + 0.1, bz + 0.22);
  cassette.rotation.set(-0.22, 0.28, 0.06);
  cassette.castShadow = true;
  group.add(cassette);
  registerInteractive(cassette, {
    type: "prop",
    label: "NLP 90% Cassette · click to launch NLP Lab",
    onClick: () => onSelectChannel("nlp", "Inserted NLP 90% Query Tape!")
  });

  // Retro beige mouse on the grassy hill front-left corner
  const mouseGroup = new THREE.Group();
  const mouseShell = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.08, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xeae6dc, roughness: 0.45 })
  );
  mouseShell.castShadow = true;
  const btnL = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.02, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xc8c2b4, roughness: 0.4 })
  );
  btnL.position.set(-0.04, 0.042, 0.06);
  const btnR = btnL.clone();
  btnR.position.x = 0.04;
  mouseGroup.add(mouseShell, btnL, btnR);
  const mx = -0.1;
  const mz = 1.24;
  mouseGroup.position.set(mx, getHillY(mx, mz) + 0.05, mz);
  mouseGroup.scale.setScalar(1.35);
  mouseGroup.rotation.y = 0.35;
  group.add(mouseGroup);



  // YADENDER_LINEUP_BIRD: right-side hill bird to complete Bird · Cat · Bird · Dog · Bird lineup
  {
    const lb = createBird(0x38bdf8, 0xe0f2fe, 0x0284c7, 0.92);
    const lbx = 1.82;
    const lbz = 1.46;
    const lby = getHillY(lbx, lbz);
    lb.bird.position.set(lbx, lby, lbz);
    lb.bird.rotation.y = -0.55;
    group.add(lb.bird);
    const state = {
      bird: lb.bird, head: lb.head, wingLPivot: lb.wingLPivot, wingRPivot: lb.wingRPivot,
      mode: "ground", baseY: lby, baseRot: -0.55, phase: 2.4, chirpTimer: 0, speed: 1
    };
    animatedBirds.push(state);
    registerInteractive(lb.bird, {
      type: "bird",
      label: "Skye bird · click for a tip!",
      onClick: () => {
        const wp = lb.bird.position.clone().add(new THREE.Vector3(0, 0.25, 0));
        spawnSparks(wp, 0x38bdf8, 7);
        const tip = BIRD_TIPS[birdTipIdx % BIRD_TIPS.length];
        birdTipIdx += 1;
        onToast(tip, "bird");
      }
    });
  }

  // YADENDER_MUSIC_PLAYER_PROP — prominent labelled retro cassette/boombox deck
  const musicDeckGroup = new THREE.Group();
  const deckBodyMat = new THREE.MeshStandardMaterial({ color: 0x1b365d, roughness: 0.45, metalness: 0.25 });
  const deckTrimMat = new THREE.MeshStandardMaterial({ color: 0xf8d958, roughness: 0.5 });
  const deckDarkMat = new THREE.MeshStandardMaterial({ color: 0x0d1b2a, roughness: 0.6 });
  const deckAccentMat = new THREE.MeshStandardMaterial({ color: 0xc93836, roughness: 0.45 });

  const deckBody = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.38, 0.26), deckBodyMat);
  deckBody.position.y = 0.19;
  deckBody.castShadow = true;
  musicDeckGroup.add(deckBody);

  const deckTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.28), deckTrimMat);
  deckTopTrim.position.y = 0.39;
  musicDeckGroup.add(deckTopTrim);

  // Cassette window
  const cassetteWindow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.20, 0.02), deckDarkMat);
  cassetteWindow.position.set(0, 0.21, 0.135);
  musicDeckGroup.add(cassetteWindow);

  // Spinning reels
  const reelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const reelL = new THREE.Group();
  const reelR = new THREE.Group();
  for (const [grp, rx] of [[reelL, -0.11], [reelR, 0.11]]) {
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.025, 16), reelMat);
    outer.rotation.x = Math.PI / 2;
    grp.add(outer);
    for (let k = 0; k < 3; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.03), deckDarkMat);
      spoke.rotation.z = (k * Math.PI) / 3;
      grp.add(spoke);
    }
    grp.position.set(rx, 0.21, 0.148);
    musicDeckGroup.add(grp);
  }

  // Play button + LED
  const playBtn = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.045, 0.035), deckAccentMat);
  playBtn.position.set(-0.16, 0.07, 0.138);
  musicDeckGroup.add(playBtn);

  const ledMatDeck = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 0.6,
    roughness: 0.3
  });
  const ledMesh = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), ledMatDeck);
  ledMesh.position.set(0.22, 0.34, 0.145);
  musicDeckGroup.add(ledMesh);

  // Speaker grille lines
  for (let i = 0; i < 4; i++) {
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.016, 0.02), deckDarkMat);
    grille.position.set(0.15, 0.06 + i * 0.032, 0.138);
    musicDeckGroup.add(grille);
  }

  // Floating 3D label sprite above the deck
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 640;
  labelCanvas.height = 120;
  const lctx = labelCanvas.getContext("2d");
  lctx.fillStyle = "#173454";
  lctx.beginPath();
  lctx.roundRect(8, 12, 624, 96, 24);
  lctx.fill();
  lctx.lineWidth = 6;
  lctx.strokeStyle = "#c9f05e";
  lctx.stroke();
  lctx.fillStyle = "#c9f05e";
  lctx.font = "800 30px ui-monospace, Menlo, monospace";
  lctx.textAlign = "center";
  lctx.textBaseline = "middle";
  lctx.fillText("♪ TAPE DECK · CLICK TO PLAY", 320, 60);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
  const labelSprite = new THREE.Sprite(labelMat);
  labelSprite.scale.set(1.28, 0.24, 1);
  labelSprite.position.set(0, 0.72, 0);
  musicDeckGroup.add(labelSprite);

  // Place prominently in the grass near front-center-left, clear of PY/SQL cubes
  const mdx = -0.18;
  const mdz = 1.78;
  musicDeckGroup.position.set(mdx, getHillY(mdx, mdz) + 0.02, mdz);
  musicDeckGroup.rotation.y = 0.18;
  musicDeckGroup.scale.setScalar(1.12);
  group.add(musicDeckGroup);

  registerInteractive(musicDeckGroup, {
    type: "music-player",
    label: "🎵 My Shazam Tracks · Click to Play Music",
    onClick: () => {
      if (typeof onSelectChannel === "function") onSelectChannel("music");
      if (typeof window !== "undefined") {
        if (window.__yadenderZoomToCRT) window.__yadenderZoomToCRT();
        if (window.__yadenderMusic && typeof window.__yadenderMusic.play === "function") {
          window.__yadenderMusic.play();
        }
      }
      spawnSparks(musicDeckGroup.position.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xc9f05e, 10);
      onToast("▶ Playing My Shazam Tracks — watch the animals dance!", "music");
    }
  });


  // YADENDER_LANDING_DOG_BUBBLE: 3D speech bubble above dog on landing page
  const dogBubbleCanvas = document.createElement("canvas");
  dogBubbleCanvas.width = 640;
  dogBubbleCanvas.height = 180;
  const dogBubbleCtx = dogBubbleCanvas.getContext("2d");
  function drawDogBubble(text) {
    dogBubbleCtx.clearRect(0, 0, 640, 180);
    dogBubbleCtx.fillStyle = "rgba(255,255,255,0.96)";
    dogBubbleCtx.strokeStyle = "#173454";
    dogBubbleCtx.lineWidth = 8;
    dogBubbleCtx.beginPath();
    dogBubbleCtx.roundRect(10, 10, 620, 130, 28);
    dogBubbleCtx.fill();
    dogBubbleCtx.stroke();
    // little pointer triangle
    dogBubbleCtx.beginPath();
    dogBubbleCtx.moveTo(290, 140);
    dogBubbleCtx.lineTo(350, 140);
    dogBubbleCtx.lineTo(320, 176);
    dogBubbleCtx.closePath();
    dogBubbleCtx.fillStyle = "rgba(255,255,255,0.96)";
    dogBubbleCtx.fill();
    dogBubbleCtx.strokeStyle = "#173454";
    dogBubbleCtx.lineWidth = 8;
    dogBubbleCtx.stroke();
    dogBubbleCtx.fillStyle = "#173454";
    dogBubbleCtx.font = "800 32px ui-monospace, Menlo, monospace";
    dogBubbleCtx.textAlign = "center";
    dogBubbleCtx.textBaseline = "middle";
    dogBubbleCtx.fillText(String(text).slice(0, 30), 320, 76);
  }
  drawDogBubble("Woof! Who are you?");
  const dogBubbleTex = new THREE.CanvasTexture(dogBubbleCanvas);
  dogBubbleTex.colorSpace = THREE.SRGBColorSpace;
  const dogBubbleMat = new THREE.SpriteMaterial({ map: dogBubbleTex, transparent: true, depthTest: false });
  const dogBubbleSprite = new THREE.Sprite(dogBubbleMat);
  dogBubbleSprite.scale.set(1.35, 0.38, 1);
  dogBubbleSprite.position.set(0, 1.05, 0.1);
  dogBubbleSprite.visible = false;
  dogGroup.add(dogBubbleSprite);
  let lastDogBubbleText = "Woof! Who are you?";

  // Ensure perched bird stays visible on landing by reparenting a small helper? Keep hidden with CRT on landing.


  // =====================================================================
  // YADENDER_LANDING_EXTRA: more hill characters + flowers + diverse sky birds
  // =====================================================================
  const extraHillChars = [];
  const extraSkyBirds = [];
  const landingFlowers = [];

  // --- Helper: create Bunny ---
  function createBunny(x, z, rotY = 0.2) {
    const g = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color: 0xf8f7f4, roughness: 0.78 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xffa6c1, roughness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1f29, roughness: 0.25 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), fur);
    body.scale.set(0.95, 1.05, 1.15);
    body.position.y = 0.19;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), fur);
    head.position.set(0, 0.35, 0.06);
    g.add(head);
    // Long ears
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.14, 6, 10), fur);
      ear.position.set(sx * 0.05, 0.50, 0.02);
      ear.rotation.z = sx * -0.12;
      g.add(ear);
      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.10, 5, 8), pink);
      inner.position.set(sx * 0.05, 0.50, 0.032);
      inner.rotation.z = sx * -0.12;
      g.add(inner);
    }
    // Eyes & nose
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), dark);
      eye.position.set(sx * 0.048, 0.37, 0.15);
      g.add(eye);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), pink);
    nose.position.set(0, 0.33, 0.172);
    g.add(nose);
    // Tail puff
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), fur);
    tail.position.set(0, 0.17, -0.18);
    g.add(tail);
    // Feet
    for (const sx of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), fur);
      foot.scale.set(1.1, 0.55, 1.4);
      foot.position.set(sx * 0.08, 0.03, 0.05);
      g.add(foot);
    }
    const y = getHillY(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.userData.keepOnLanding = true;
    g.userData.isExtraHillChar = true;
    group.add(g);
    extraHillChars.push({ group: g, baseY: y, kind: "bunny", phase: Math.random() * 6.28 });
    return g;
  }

  // --- Helper: create Chick/Duckling ---
  function createChick(x, z, rotY = -0.2) {
    const g = new THREE.Group();
    const yellow = new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.65 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xff8a00, roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.25 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), yellow);
    body.scale.set(1.0, 0.92, 1.08);
    body.position.y = 0.15;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), yellow);
    head.position.set(0, 0.30, 0.04);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 8), orange);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.29, 0.14);
    g.add(beak);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), dark);
      eye.position.set(sx * 0.042, 0.325, 0.12);
      g.add(eye);
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), yellow);
      wing.scale.set(0.6, 0.8, 1.2);
      wing.position.set(sx * 0.135, 0.16, 0);
      g.add(wing);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.07), orange);
      foot.position.set(sx * 0.055, 0.02, 0.02);
      g.add(foot);
    }
    const y = getHillY(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.userData.keepOnLanding = true;
    g.userData.isExtraHillChar = true;
    group.add(g);
    extraHillChars.push({ group: g, baseY: y, kind: "chick", phase: Math.random() * 6.28 });
    return g;
  }

  // --- Helper: create Little Fox ---
  function createFox(x, z, rotY = 0.35) {
    const g = new THREE.Group();
    const orange = new THREE.MeshStandardMaterial({ color: 0xe85d04, roughness: 0.72 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xfff4e6, roughness: 0.78 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.25 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), orange);
    body.scale.set(0.95, 0.85, 1.35);
    body.position.y = 0.22;
    body.castShadow = true;
    g.add(body);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), cream);
    chest.scale.set(0.85, 0.8, 1.0);
    chest.position.set(0, 0.19, 0.12);
    g.add(chest);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), orange);
    head.scale.set(1.05, 0.92, 1.0);
    head.position.set(0, 0.38, 0.14);
    g.add(head);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.13, 8), cream);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.35, 0.26);
    g.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), dark);
    nose.position.set(0, 0.35, 0.33);
    g.add(nose);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), orange);
      ear.position.set(sx * 0.075, 0.50, 0.10);
      ear.rotation.y = Math.PI / 4;
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), dark);
      eye.position.set(sx * 0.055, 0.41, 0.24);
      g.add(eye);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.15, 8), orange);
      leg.position.set(sx * 0.09, 0.085, 0.14);
      g.add(leg);
      const backLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.15, 8), orange);
      backLeg.position.set(sx * 0.09, 0.085, -0.12);
      g.add(backLeg);
    }
    // Fluffy tail with white tip
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 10), orange);
    tail.rotation.x = -1.05;
    tail.position.set(0, 0.28, -0.28);
    g.add(tail);
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), cream);
    tailTip.position.set(0, 0.36, -0.42);
    g.add(tailTip);
    const y = getHillY(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.userData.keepOnLanding = true;
    g.userData.isExtraHillChar = true;
    group.add(g);
    extraHillChars.push({ group: g, baseY: y, kind: "fox", phase: Math.random() * 6.28 });
    return g;
  }

  // --- Helper: create Turtle ---
  function createTurtle(x, z, rotY = -0.3) {
    const g = new THREE.Group();
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.65 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x74c69d, roughness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.25 });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
    shell.scale.set(1.2, 0.85, 1.3);
    shell.position.y = 0.10;
    shell.castShadow = true;
    g.add(shell);
    const under = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.04, 12), skinMat);
    under.scale.set(1.2, 1, 1.3);
    under.position.y = 0.09;
    g.add(under);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), skinMat);
    head.position.set(0, 0.14, 0.19);
    g.add(head);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), dark);
      eye.position.set(sx * 0.032, 0.16, 0.24);
      g.add(eye);
    }
    for (const [lx, lz] of [[-0.1, 0.11], [0.1, 0.11], [-0.1, -0.11], [0.1, -0.11]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.07, 8), skinMat);
      leg.position.set(lx, 0.045, lz);
      g.add(leg);
    }
    const y = getHillY(x, z);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.userData.keepOnLanding = true;
    g.userData.isExtraHillChar = true;
    group.add(g);
    extraHillChars.push({ group: g, baseY: y, kind: "turtle", phase: Math.random() * 6.28 });
    return g;
  }

  // Place extra hill characters cleanly between/flanking existing Cat (-0.95) & Dog (0.95) and Birds (-1.78, 0.02, 1.82)
  createFox(-1.38, 1.50, 0.45);
  createBunny(-0.48, 1.60, 0.15);
  createChick(0.48, 1.62, -0.15);
  createTurtle(1.38, 1.50, -0.35);

  // --- Helper: Custom diverse flying birds ---
  function createFlyingBirdType(type, x, z, rotY, scale = 1) {
    const g = new THREE.Group();
    let bodyColor = 0x38bdf8, bellyColor = 0xe0f2fe, wingColor = 0x0284c7;
    if (type === "cardinal") { bodyColor = 0xef4444; bellyColor = 0xfee2e2; wingColor = 0xb91c1c; }
    else if (type === "dove") { bodyColor = 0xf8fafc; bellyColor = 0xe2e8f0; wingColor = 0xcbd5e1; }
    else if (type === "parrot") { bodyColor = 0x22c55e; bellyColor = 0xfef08a; wingColor = 0x15803d; }
    else if (type === "bluejay") { bodyColor = 0x2563eb; bellyColor = 0xdbeafe; wingColor = 0x1e40af; }
    else if (type === "swallow") { bodyColor = 0x1e293b; bellyColor = 0xf8fafc; wingColor = 0x334155; }

    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.55 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: bellyColor, roughness: 0.6 });
    const wingMat = new THREE.MeshStandardMaterial({ color: wingColor, roughness: 0.55 });
    const beakMat = new THREE.MeshStandardMaterial({ color: type === "dove" || type === "swallow" ? 0x475569 : 0xf59e0b, roughness: 0.4 });

    const bodyLen = type === "swallow" ? 0.28 : (type === "dove" ? 0.22 : 0.2);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), bodyMat);
    body.scale.set(0.85, 0.78, bodyLen / 0.16);
    g.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), bellyMat);
    belly.scale.set(0.85, 0.55, 1.2);
    belly.position.set(0, -0.04, 0.04);
    g.add(belly);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), bodyMat);
    head.position.set(0, 0.05, 0.16);
    g.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 8), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.04, 0.25);
    g.add(beak);

    // Crest for bluejay/cardinal
    if (type === "bluejay" || type === "cardinal") {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.10, 6), wingMat);
      crest.position.set(0, 0.13, 0.14);
      crest.rotation.x = -0.35;
      g.add(crest);
    }

    // Different wings
    const wingSpan = type === "dove" ? 0.28 : (type === "swallow" ? 0.26 : 0.22);
    const wingLPivot = new THREE.Group();
    wingLPivot.position.set(-0.09, 0.05, 0);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.018, 0.14), wingMat);
    wingL.position.set(-wingSpan / 2, 0, 0);
    wingL.rotation.z = 0.12;
    wingLPivot.add(wingL);
    g.add(wingLPivot);

    const wingRPivot = new THREE.Group();
    wingRPivot.position.set(0.09, 0.05, 0);
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(wingSpan, 0.018, 0.14), wingMat);
    wingR.position.set(wingSpan / 2, 0, 0);
    wingR.rotation.z = -0.12;
    wingRPivot.add(wingR);
    g.add(wingRPivot);

    // Forked/long tail for swallow/parrot
    const tailLen = type === "swallow" ? 0.22 : (type === "parrot" ? 0.20 : 0.12);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(type === "swallow" ? 0.045 : 0.06, tailLen, 6), wingMat);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.01, -0.16);
    g.add(tail);

    const y = (type === "dove" || type === "parrot") ? 2.05 : 1.85;
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    g.scale.setScalar(scale);
    g.userData.keepOnLanding = true;
    group.add(g);
    return { group: g, wingLPivot, wingRPivot, type, cx: x, cy: y, cz: z };
  }

  // Add 5 different flying birds in the visible sky
  const flyingDefs = [
    { type: "swallow", x: -1.7, y: 1.88, z: 0.3, rotY: 0.4, scale: 1.15, rx: 2.8, rz: 1.2, speed: 0.65, phase: 0.2 },
    { type: "cardinal", x: 1.6, y: 1.82, z: 0.4, rotY: -0.5, scale: 1.05, rx: 2.4, rz: 1.1, speed: 0.75, phase: 1.8 },
    { type: "dove", x: -0.6, y: 2.08, z: -0.4, rotY: 0.1, scale: 1.25, rx: 3.1, rz: 1.5, speed: 0.5, phase: 3.1 },
    { type: "parrot", x: 0.8, y: 1.95, z: 0.1, rotY: -0.2, scale: 1.0, rx: 2.2, rz: 1.0, speed: 0.8, phase: 4.2 },
    { type: "bluejay", x: -2.2, y: 1.98, z: -0.2, rotY: 0.6, scale: 1.05, rx: 3.4, rz: 1.3, speed: 0.58, phase: 5.0 }
  ];
  for (const fd of flyingDefs) {
    const fb = createFlyingBirdType(fd.type, fd.x, fd.z, fd.rotY, fd.scale);
    extraSkyBirds.push({ ...fb, ...fd });
  }

  // --- Add colorful flowers on hill, low and away from character spots ---
  const flowerColors = [0xff6b9d, 0xffd166, 0xffffff, 0xc084fc, 0xfb7185, 0x60a5fa, 0xf97316];
  function addFlowerCluster(cx, cz, count = 3) {
    for (let i = 0; i < count; i++) {
      const ox = (Math.random() - 0.5) * 0.28;
      const oz = (Math.random() - 0.5) * 0.24;
      const fx = cx + ox;
      const fz = cz + oz;
      const fy = getHillY(fx, fz);
      const col = flowerColors[Math.floor(Math.random() * flowerColors.length)];
      const stemH = 0.07 + Math.random() * 0.05;
      const fl = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, stemH, 5), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 }));
      stem.position.y = stemH / 2;
      fl.add(stem);
      const petalMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 });
      const centerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
      for (let p = 0; p < 5; p++) {
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), petalMat);
        const ang = (p / 5) * Math.PI * 2;
        petal.scale.set(1.3, 0.55, 1.0);
        petal.position.set(Math.cos(ang) * 0.024, stemH + 0.008, Math.sin(ang) * 0.024);
        fl.add(petal);
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), centerMat);
      center.position.y = stemH + 0.014;
      fl.add(center);
      fl.position.set(fx, fy, fz);
      fl.userData.isFlower = true;
      fl.userData.keepOnLanding = true;
      group.add(fl);
      landingFlowers.push({ mesh: fl, baseY: fy, phase: Math.random() * 6.28 });
    }
  }

  // Scatter flowers along hill edges/background so characters stay clearly visible
  const flowerSpots = [
    [-2.15, 1.32], [-2.0, 1.65], [-1.55, 1.18], [-1.1, 1.28],
    [-0.55, 1.26], [-0.15, 1.24], [0.3, 1.27], [0.75, 1.25],
    [1.2, 1.28], [1.62, 1.18], [2.02, 1.36], [2.18, 1.68],
    [-1.9, 1.95], [-0.8, 1.92], [0.85, 1.92], [1.9, 1.96]
  ];
  for (const [fx, fz] of flowerSpots) addFlowerCluster(fx, fz, 2);

  function update(elapsed, dt) {
    const _ms = (typeof window !== "undefined" && window.__yadenderMusicState) || null;
    const _cheering = typeof window !== "undefined" && Date.now() < (window.__yadenderCheerUntil || 0);
    const _landingNow = typeof window !== "undefined" && window.__yadenderLanding !== false;
    // YADENDER_LANDING_VISIBILITY_CONTROL: hide Tape Deck/cubes/books on landing; keep animals+flowers+sky birds on landing AND main page
    {
      const _allowedOnLanding = new Set();
      if (typeof catGroup !== "undefined" && catGroup) _allowedOnLanding.add(catGroup);
      if (typeof dogGroup !== "undefined" && dogGroup) _allowedOnLanding.add(dogGroup);
      if (typeof animatedBirds !== "undefined") {
        for (const b of animatedBirds) {
          if (b && b.bird) {
            _allowedOnLanding.add(b.bird);
            if (b.bird.parent) _allowedOnLanding.add(b.bird.parent);
          }
        }
      }
      if (typeof extraHillChars !== "undefined") {
        for (const eh of extraHillChars) if (eh && eh.group) _allowedOnLanding.add(eh.group);
      }
      if (typeof landingFlowers !== "undefined") {
        for (const fl of landingFlowers) if (fl && fl.mesh) _allowedOnLanding.add(fl.mesh);
      }
      if (typeof extraSkyBirds !== "undefined") {
        for (const fb of extraSkyBirds) if (fb && fb.group) _allowedOnLanding.add(fb.group);
      }

      // Tape deck & props explicit visibility
      if (typeof musicDeckGroup !== "undefined" && musicDeckGroup) {
        musicDeckGroup.visible = !_landingNow;
        musicDeckGroup.traverse((o) => { if (o && o.isSprite) o.visible = !_landingNow; });
      }
      if (typeof cubeItems !== "undefined") {
        for (const c of cubeItems) if (c && c.cube) c.cube.visible = !_landingNow;
      }
      if (typeof orb !== "undefined" && orb) orb.visible = !_landingNow;
      if (typeof mouseGroup !== "undefined" && mouseGroup) mouseGroup.visible = !_landingNow;

      // Traverse critters group children
      if (typeof group !== "undefined" && group && Array.isArray(group.children)) {
        for (const ch of group.children) {
          if (!ch) continue;
          if (_landingNow) {
            if (!ch.userData.__ylOrigVisSet) {
              ch.userData.__ylOrigVis = ch.visible;
              ch.userData.__ylOrigVisSet = true;
            }
            ch.visible = _allowedOnLanding.has(ch);
          } else {
            // On main page: show original props + keep extra chars/birds/flowers visible
            ch.visible = true;
            delete ch.userData.__ylOrigVisSet;
          }
        }
      }
    }
    const _dancing = !!(_ms && _ms.playing) || _cheering || _landingNow;
    const _beat = _dancing ? (_ms && _ms.beat ? _ms.beat : 0.65) : 0;
    const _energy = _dancing ? (_cheering || _landingNow ? 1.0 : (_ms.energy || 0.85)) : 0;

    // YADENDER_LINEUP_OVERRIDE: arrange cat, dog, birds in clean line on hill + sky birds visible
    if (_landingNow) {
      catGroup.position.set(-0.95, getHillY(-0.95, 1.52), 1.52);
      catGroup.rotation.y = 0.38;
      dogGroup.position.set(0.95, getHillY(0.95, 1.52), 1.52);
      dogGroup.rotation.y = -0.38;
      let gbIdx = 0;
      for (const b of animatedBirds) {
        if (b.mode === "ground") {
          const gx = gbIdx === 0 ? -1.78 : (gbIdx === 1 ? 0.02 : 1.82);
          const gz = gbIdx === 1 ? 1.40 : 1.48;
          b.baseY = getHillY(gx, gz);
          b.bird.position.set(gx, b.baseY, gz);
          b.baseRot = gbIdx === 1 ? 0.05 : (gbIdx === 0 ? 0.5 : -0.5);
          b.bird.visible = true;
          gbIdx++;
        } else if (b.mode === "sky") {
          b.bird.visible = true;
        }
      }
    }
    // Hide ALL props/cubes/books/mouse/deck on landing; keep only cat, dog, birds
    if (typeof cubeItems !== "undefined") {
      for (const c of cubeItems) { if (c && c.cube) c.cube.visible = !_landingNow; }
    }
    if (typeof musicDeckGroup !== "undefined" && musicDeckGroup) musicDeckGroup.visible = !_landingNow;
    if (typeof mouseGroup !== "undefined" && mouseGroup) mouseGroup.visible = !_landingNow;
    if (typeof orb !== "undefined" && orb) orb.visible = !_landingNow;
    if (typeof bookStack !== "undefined" && bookStack) bookStack.visible = !_landingNow;
    if (typeof booksGroup !== "undefined" && booksGroup) booksGroup.visible = !_landingNow;
    if (typeof cassette !== "undefined" && cassette) cassette.visible = !_landingNow;

    const _birdParents = new Set();
    if (typeof animatedBirds !== "undefined") {
      for (const b of animatedBirds) {
        if (b && b.bird) {
          _birdParents.add(b.bird);
          if (b.bird.parent) _birdParents.add(b.bird.parent);
        }
      }
    }
    if (typeof group !== "undefined" && group && Array.isArray(group.children)) {
      for (const ch of group.children) {
        if (!ch) continue;
        const keepOnLanding = (ch === catGroup) || (ch === dogGroup) || _birdParents.has(ch) || (ch.userData && (ch.userData.keepOnLanding || ch.userData.isFlower || ch.userData.isExtraHillChar));
        if (_landingNow) {
          if (!ch.userData.__ylOrigVisibleSet) {
            ch.userData.__ylOrigVisible = ch.visible;
            ch.userData.__ylOrigVisibleSet = true;
          }
          ch.visible = keepOnLanding;
        } else if (ch.userData.__ylOrigVisibleSet) {
          ch.visible = ch.userData.__ylOrigVisible;
          delete ch.userData.__ylOrigVisibleSet;
        }
      }
    }
    if (typeof dogBubbleSprite !== "undefined" && dogBubbleSprite) {
      dogBubbleSprite.visible = false;
      const desiredText = (typeof window !== "undefined" && window.__yadenderDogGreeting) || "Woof! Who are you?";
      if (desiredText !== lastDogBubbleText) {
        lastDogBubbleText = desiredText;
        drawDogBubble(desiredText);
        dogBubbleTex.needsUpdate = true;
      }
      dogBubbleSprite.position.y = 1.05 + Math.sin(elapsed * 3.5) * 0.04;
    }

    // Animate birds
    for (const b of animatedBirds) {
      b.phase += dt;
      if (b.chirpTimer > 0) {
        b.chirpTimer = Math.max(0, b.chirpTimer - dt);
      }

      if (b.mode === "perch") {
        const danceHop = _dancing ? Math.abs(Math.sin(elapsed * 7.2 + b.phase)) * 0.16 * _energy : 0;
        const hop = (b.chirpTimer > 0 ? Math.abs(Math.sin(b.chirpTimer * 18)) * 0.24 : 0) + danceHop;
        b.bird.position.y = b.baseY + hop;
        b.bird.rotation.z = _dancing ? Math.sin(elapsed * 6.5 + b.phase) * 0.14 * _energy : 0;
        b.bird.rotation.y = -0.35 + (_dancing ? Math.sin(elapsed * 6.0 + b.phase) * 0.45 * _energy : 0);
        b.head.rotation.x = Math.sin(elapsed * 2.4) * 0.14 - (b.chirpTimer > 0 ? 0.25 : 0) + (_dancing ? Math.sin(elapsed * 9.5 + b.phase) * 0.18 * _energy : 0);
        b.head.rotation.y = Math.sin(elapsed * 1.1) * 0.28 + (_dancing ? Math.sin(elapsed * 7.5 + b.phase) * 0.45 * _energy : 0);
        const flap = (b.chirpTimer > 0 ? Math.sin(b.chirpTimer * 26) * 0.65 : 0.06) + (_dancing ? Math.sin(elapsed * 14 + b.phase) * 0.55 * _energy : 0);
        b.wingLPivot.rotation.z = flap;
        b.wingRPivot.rotation.z = -flap;
      } else if (b.mode === "ground") {
        const peck = Math.max(0, Math.sin(elapsed * 1.7 + b.phase)) > 0.86;
        const danceHop = _dancing ? Math.abs(Math.sin(elapsed * 7.5 + b.phase)) * 0.20 * _energy : 0;
        const hop = (b.chirpTimer > 0
          ? Math.abs(Math.sin(b.chirpTimer * 16)) * 0.26
          : Math.max(0, Math.sin(elapsed * 3.1 + b.phase)) * 0.05) + danceHop;
        b.bird.position.y = b.baseY + hop;
        b.bird.rotation.y = b.baseRot + Math.sin(elapsed * 0.9 + b.phase) * 0.28 + (_dancing ? Math.sin(elapsed * 5.5 + b.phase) * 0.65 * _energy : 0);
        b.bird.rotation.z = _dancing ? Math.sin(elapsed * 8 + b.phase) * 0.15 * _energy : 0;
        b.head.rotation.x = peck ? 0.55 : 0.05;
        b.head.rotation.z = _dancing ? Math.sin(elapsed * 9 + b.phase) * 0.2 * _energy : 0;
        const flap = (b.chirpTimer > 0 ? Math.sin(b.chirpTimer * 24) * 0.72 : 0.05) + (_dancing ? Math.sin(elapsed * 15 + b.phase) * 0.6 * _energy : 0);
        b.wingLPivot.rotation.z = flap;
        b.wingRPivot.rotation.z = -flap;
      } else if (b.mode === "sky") {
        const t = elapsed * (b.speed || 0.6) + b.offset;
        const skyScale = _landingNow ? 0.82 : 1.0;
        const x = Math.cos(t) * (b.rx || 3.2) * skyScale;
        const z = (b.cz || 0.5) + Math.sin(t) * (b.rz || 1.8) * skyScale;
        const baseSkyY = _landingNow ? 1.92 : (b.cy || 3.0);
        const y = baseSkyY + Math.sin(t * 2) * 0.32 + (_dancing ? Math.sin(elapsed * 7 + b.offset) * 0.18 * _energy : 0);
        const dx = -Math.sin(t) * b.rx * b.speed;
        const dz = Math.cos(t) * b.rz * b.speed;
        b.bird.position.set(x, y, z);
        b.bird.rotation.y = Math.atan2(dx, dz);
        b.bird.rotation.z = _dancing ? Math.sin(elapsed * 6 + b.offset) * 0.18 * _energy : 0;
        const flapSpeed = _dancing ? 14.5 : 7.8;
        const flap = Math.sin(elapsed * flapSpeed + b.offset) * (_dancing ? 0.92 : 0.72);
        b.wingLPivot.rotation.z = flap;
        b.wingRPivot.rotation.z = -flap;
      }
    }

    // Animate new 4-legged cat (breathing, head, tail, legs, dance)
    if (catState.wakeTimer > 0) {
      catState.wakeTimer = Math.max(0, catState.wakeTimer - dt);
    }
    const catAwake = catState.wakeTimer > 0 || catState.hover || _dancing;
    const breath = 1 + Math.sin(elapsed * (_dancing ? 6.0 : 2.2)) * 0.025;
    catBody.scale.set(0.98 * breath, 0.82 * breath, 1.28 * breath);
    if (catHeadPivot) {
      catHeadPivot.position.y = 0.50 + Math.sin(elapsed * (_dancing ? 8.8 : 2.6)) * 0.018;
      catHeadPivot.rotation.z = Math.sin(elapsed * (_dancing ? 8.5 : 3.0)) * (_dancing ? 0.17 : 0.055);
      catHeadPivot.rotation.x = _dancing ? Math.sin(elapsed * 7.4) * 0.11 : Math.sin(elapsed * 2.1) * 0.035;
    }
    if (catTailPivot) {
      catTailPivot.rotation.x = -0.15 + Math.sin(elapsed * (_dancing ? 12.5 : 4.2)) * (_dancing ? 0.32 : 0.12);
      catTailPivot.rotation.z = Math.sin(elapsed * (_dancing ? 10.5 : 3.4)) * (_dancing ? 0.34 : 0.10);
    }
    for (let li = 0; li < catLegs.length; li++) {
      const legObj = catLegs[li];
      const lift = _dancing ? Math.max(0, Math.sin(elapsed * 9.5 + li * 1.6)) * 0.06 * _energy : 0;
      legObj.leg.position.y = legObj.baseY + lift;
      legObj.paw.position.y = 0.025 + lift;
    }
    if (_dancing) {
      catGroup.position.y = getHillY(-0.95, 1.52) + Math.abs(Math.sin(elapsed * 6.5)) * 0.11 * _energy + _beat * 0.05;
      catGroup.rotation.z = Math.sin(elapsed * 6.5) * 0.09 * _energy;
    } else {
      catGroup.position.y = getHillY(-0.95, 1.52);
      catGroup.rotation.z = 0;
    }
    if (_dancing) {
      catGroup.position.y = catGroup.userData.baseY + Math.abs(Math.sin(elapsed * 6.5)) * 0.16 * _energy + _beat * 0.06;
      catGroup.rotation.z = catGroup.userData.baseRotZ + Math.sin(elapsed * 6.5) * 0.12 * _energy;
      catGroup.rotation.y = catGroup.userData.baseRotY + Math.sin(elapsed * 3.25) * 0.25 * _energy;
    } else {
      catGroup.position.y = catGroup.userData.baseY;
      catGroup.rotation.z = catGroup.userData.baseRotZ;
      catGroup.rotation.y = catGroup.userData.baseRotY;
    }

    // Animate dog wagging & excited fetch hop (+ dancing when music plays)
    const wagSpeed = dogState.hopTimer > 0 ? 18 : (_dancing ? 16 : 7.5);
    dogTailPivot.rotation.y = Math.sin(elapsed * wagSpeed) * (_dancing ? 0.62 : 0.42);
    if (dogState.hopTimer > 0) {
      dogState.hopTimer = Math.max(0, dogState.hopTimer - dt);
      const t = 1 - dogState.hopTimer / 1.5;
      dogGroup.position.y = dogY + Math.abs(Math.sin(t * Math.PI * 3)) * 0.32;
      dogGroup.position.x = dogX + Math.sin(t * Math.PI) * 0.38;
      orb.position.y = orbBaseY + Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.42;
    } else {
      dogGroup.position.x = dogX;
      dogGroup.position.y = dogY + (_dancing ? Math.abs(Math.sin(elapsed * 7.5)) * 0.20 * _energy + _beat * 0.06 : 0);
      dogGroup.rotation.y = _dancing ? Math.sin(elapsed * 3.75) * 0.28 * _energy : 0;
      dogGroup.rotation.z = _dancing ? Math.sin(elapsed * 7.5) * 0.10 * _energy : 0;
      orb.position.y = orbBaseY + Math.sin(elapsed * (_dancing ? 6.5 : 2.2)) * (_dancing ? 0.16 : 0.06);
    }
    orb.rotation.y = elapsed * 1.1;
    orb.rotation.x = elapsed * 0.6;

    // Float glowing skill cubes subtly
    for (const c of cubeItems) {
      c.cube.position.y = c.baseY + Math.sin(elapsed * (_dancing ? 5.0 : 2.0) + c.phase) * (c.hovered ? 0.09 : (_dancing ? 0.09 * _energy : 0.035));
      c.cube.material.emissiveIntensity = c.hovered ? 0.68 : c.baseEmissive;
    }


    // YADENDER_MUSIC_PLAYER_ANIM
    if (typeof window !== "undefined" && window.__yadenderMusicState && window.__yadenderMusicState.playing) {
      reelL.rotation.z -= dt * 4.2;
      reelR.rotation.z -= dt * 4.2;
      ledMatDeck.emissiveIntensity = 1.3 + Math.sin(elapsed * 10) * 0.6;
    } else {
      ledMatDeck.emissiveIntensity = 0.45 + Math.sin(elapsed * 2.5) * 0.15;
    }


    // YADENDER_LANDING_EXTRA_ANIM: animate extra hill chars, flowers, diverse sky birds
    for (const eh of extraHillChars) {
      if (!eh.group) continue;
      const hop = _dancing ? Math.abs(Math.sin(elapsed * 7.0 + eh.phase)) * 0.07 * _energy : 0;
      eh.group.position.y = eh.baseY + hop;
      if (eh.kind === "bunny") {
        eh.group.rotation.z = _dancing ? Math.sin(elapsed * 7.0 + eh.phase) * 0.10 * _energy : 0;
        eh.group.position.y += _dancing ? Math.abs(Math.sin(elapsed * 9.0 + eh.phase)) * 0.04 : 0;
      } else if (eh.kind === "chick") {
        eh.group.rotation.z = _dancing ? Math.sin(elapsed * 8.5 + eh.phase) * 0.12 * _energy : 0;
      } else if (eh.kind === "fox") {
        eh.group.rotation.y = (eh.baseRot || 0.35) + (_dancing ? Math.sin(elapsed * 5.5 + eh.phase) * 0.22 * _energy : 0);
      }
    }
    for (const fl of landingFlowers) {
      if (!fl.mesh) continue;
      fl.mesh.rotation.z = Math.sin(elapsed * 2.2 + fl.phase) * 0.10;
    }
    for (const fb of extraSkyBirds) {
      if (!fb.group) continue;
      const t = elapsed * (fb.speed || 0.65) + (fb.phase || 0);
      const x = Math.cos(t) * fb.rx;
      const z = fb.cz + Math.sin(t) * fb.rz;
      const y = fb.cy + Math.sin(t * 1.8) * 0.14 + (_dancing ? Math.sin(elapsed * 7.5 + fb.phase) * 0.12 * _energy : 0);
      const dx = -Math.sin(t) * fb.rx * fb.speed;
      const dz = Math.cos(t) * fb.rz * fb.speed;
      fb.group.position.set(x, y, z);
      fb.group.rotation.y = Math.atan2(dx, dz);
      fb.group.rotation.z = _dancing ? Math.sin(elapsed * 6 + fb.phase) * 0.14 * _energy : 0;
      const flap = Math.sin(elapsed * (fb.type === "swallow" ? 15 : 11) + fb.phase) * 0.62;
      if (fb.wingLPivot) fb.wingLPivot.rotation.z = flap;
      if (fb.wingRPivot) fb.wingRPivot.rotation.z = -flap;
    }

    // Update celebration sparks
    for (let i = sparkPool.length - 1; i >= 0; i--) {
      const sp = sparkPool[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        group.remove(sp.mesh);
        sp.mesh.material.dispose();
        sparkPool.splice(i, 1);
      } else {
        sp.vel.y -= 3.8 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.x += 5 * dt;
        sp.mesh.rotation.y += 4 * dt;
        sp.mesh.material.opacity = 1 - sp.life / sp.maxLife;
      }
    }
  }

  return { group, interactables, update };
}
