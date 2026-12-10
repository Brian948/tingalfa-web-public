
/* =========================================================================
   TINGALFA · simulador3d.js (v2)
   Escenario 3D del paso a paso de #recorrido: dos líneas (perfiles y
   centrifugado en cesta) con 8 estaciones cada una.
   Script clásico: three.js se carga antes con assets/js/vendor/three-clasico.js,
   así funciona abriendo el HTML con doble clic (file://), sin servidor.
   ========================================================================= */
(function () {
  'use strict';

  const THREE = window.THREE;
  const panel = document.getElementById('sc-panel-3d');
  if (!THREE || !panel) return;

  const OrbitControls = THREE.OrbitControls;
  const RoomEnvironment = THREE.RoomEnvironment;

  // Sin WebGL no se crea nada: queda visible el esquema de la línea y la ficha
  // de cada etapa (el CSS las muestra cuando el panel no lleva data-webgl).
  function webglDisponible() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }
  if (!webglDisponible()) return;

    // Texturas procedurales compartidas (óxido, spangle de zinc y líquidos)
    function makeRustTex() {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#3d2418'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(154,68,26,0.38)' : 'rgba(26,20,18,0.45)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 14, 2 + Math.random() * 8);
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
      return t;
    }

    function makeSpangleTex() {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#d8e1eb'; ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 240; i++) {
        const x = Math.random() * 256, y = Math.random() * 256, r = 4 + Math.random() * 12;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
          k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.24)' : 'rgba(100,116,139,0.22)';
        ctx.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2);
      return t;
    }

    function makeLiquidTex(baseHex, waveHex) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = waveHex; ctx.lineWidth = 2;
      for (let y = 8; y < 128; y += 16) {
        ctx.beginPath();
        for (let x = 0; x <= 128; x += 16) {
          const wy = y + Math.sin((x / 128) * Math.PI * 2) * 3;
          x === 0 ? ctx.moveTo(x, wy) : ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
      return t;
    }

    const rustTex = makeRustTex();
    const spangleTex = makeSpangleTex();
    const tankWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.35 });
    const tankRimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.25 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.35 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.25 });

    // Generador de operarios industriales 3D articulados con EPP (casco, mameluco con reflectivos, guantes y botas)
    function createWorker({ helmetColor = 0xfacc15, crouched = false } = {}) {
      const root = new THREE.Group();
      const suitMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.72, metalness: 0.12 });
      const reflMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x94a3b8, emissiveIntensity: 0.35, roughness: 0.3 });
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.65 });
      const gloveMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.8 });
      const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
      const helmetMat = new THREE.MeshStandardMaterial({ color: helmetColor, roughness: 0.28, metalness: 0.15 });

      const legL = new THREE.Group();
      legL.position.set(-0.13, 0.78, 0);
      const thighL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.74, 12), suitMat);
      thighL.position.y = -0.37;
      thighL.castShadow = true;
      const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.25), bootMat);
      bootL.position.set(0, -0.73, 0.04);
      bootL.castShadow = true;
      legL.add(thighL, bootL);

      const legR = legL.clone();
      legR.position.x = 0.13;
      root.add(legL, legR);

      const torsoPivot = new THREE.Group();
      torsoPivot.position.set(0, 0.78, 0);
      if (crouched) {
        legL.rotation.x = -0.75;
        legR.rotation.x = -0.55;
        torsoPivot.position.y = 0.56;
        torsoPivot.rotation.x = 0.42;
      }

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.66, 14), suitMat);
      torso.position.y = 0.33;
      torso.castShadow = true;
      const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.223, 0.213, 0.055, 14), reflMat);
      stripe1.position.y = 0.44;
      const stripe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.198, 0.055, 14), reflMat);
      stripe2.position.y = 0.22;
      torsoPivot.add(torso, stripe1, stripe2);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.76, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 14), skinMat);
      head.castShadow = true;
      const helmetDome = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), helmetMat);
      helmetDome.position.y = 0.02;
      helmetDome.castShadow = true;
      const helmetBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.02, 16), helmetMat);
      helmetBrim.position.set(0, 0.02, 0.025);
      headGroup.add(head, helmetDome, helmetBrim);
      torsoPivot.add(headGroup);

      function buildArm(side) {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.26, 0.58, 0);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.30, 10), suitMat);
        upper.position.y = -0.15;
        upper.castShadow = true;
        const elbow = new THREE.Group();
        elbow.position.set(0, -0.30, 0);
        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.28, 10), suitMat);
        forearm.position.y = -0.14;
        forearm.castShadow = true;
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), gloveMat);
        hand.position.y = -0.30;
        elbow.add(forearm, hand);
        shoulder.add(upper, elbow);
        torsoPivot.add(shoulder);
        return { shoulder, elbow, hand };
      }

      const leftArm = buildArm(-1);
      const rightArm = buildArm(1);
      root.add(torsoPivot);

      return { root, torsoPivot, headGroup, leftArm, rightArm };
    }

    function buildDetailedTank(xPos, liqColor, emColor, emInt, isZinc = false) {
      const group = new THREE.Group();
      group.position.set(xPos, 0, 0);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 3.3), tankWallMat);
      deck.position.y = 0.07; deck.receiveShadow = true;
      group.add(deck);

      const wallN = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.35, 0.16), tankWallMat);
      wallN.position.set(0, 0.8, -1.35); wallN.castShadow = true; wallN.receiveShadow = true;
      const wallS = wallN.clone(); wallS.position.z = 1.35;
      const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 2.86), tankWallMat);
      wallE.position.set(1.97, 0.8, 0); wallE.castShadow = true; wallE.receiveShadow = true;
      const wallW = wallE.clone(); wallW.position.x = -1.97;
      group.add(wallN, wallS, wallE, wallW);

      for (const rx of [-1.4, -0.45, 0.45, 1.4]) {
        const ribN = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.08), tankRimMat);
        ribN.position.set(rx, 0.8, -1.46);
        const ribS = ribN.clone(); ribS.position.z = 1.46;
        group.add(ribN, ribS);
      }

      const rimN = new THREE.Mesh(new THREE.BoxGeometry(4.24, 0.08, 0.24), tankRimMat);
      rimN.position.set(0, 1.5, -1.35);
      const rimS = rimN.clone(); rimS.position.z = 1.35;
      const rimE = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 2.94), tankRimMat);
      rimE.position.set(1.97, 1.5, 0);
      const rimW = rimE.clone(); rimW.position.x = -1.97;
      group.add(rimN, rimS, rimE, rimW);

      const liqTex = isZinc
        ? makeLiquidTex('#e2e8f0', '#f59e0b')
        : makeLiquidTex('#' + liqColor.toString(16).padStart(6, '0'), '#' + emColor.toString(16).padStart(6, '0'));
      const liqGeo = new THREE.PlaneGeometry(3.78, 2.54, 24, 16);
      liqGeo.rotateX(-Math.PI / 2);
      const liqMat = new THREE.MeshStandardMaterial({
        color: liqColor,
        map: liqTex,
        emissive: new THREE.Color(emColor),
        emissiveIntensity: emInt,
        metalness: isZinc ? 0.95 : 0.35,
        roughness: isZinc ? 0.14 : 0.22,
        transparent: !isZinc,
        opacity: isZinc ? 1.0 : 0.86
      });
      const liqMesh = new THREE.Mesh(liqGeo, liqMat);
      liqMesh.position.y = 1.32;
      group.add(liqMesh);

      if (isZinc) {
        const hood = new THREE.Mesh(
          new THREE.BoxGeometry(4.3, 0.22, 0.45),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.3 })
        );
        hood.position.set(0, 2.55, -1.35);
        const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.8, 16), tankWallMat);
        duct.position.set(-1.35, 4.05, -1.35);
        group.add(hood, duct);
      }

      return { group, liqGeo, liqTex };
    }

    // =========================================================================
    // LÍNEA 01 · ESTRUCTURAS Y PERFILES (8 ESTACIONES CON ENJUAGUE)
    // =========================================================================
    const STATION_X = [-21, -15, -9, -3, 3, 9, 15, 21];
    const wrap1 = document.getElementById('plant-3d-wrap');
    const canvas1 = document.getElementById('plant-canvas');
    const renderer1 = new THREE.WebGLRenderer({ canvas: canvas1, antialias: true, powerPreference: 'high-performance' });
    renderer1.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer1.setSize(wrap1.clientWidth, canvas1.clientHeight, false);
    renderer1.toneMapping = THREE.ACESFilmicToneMapping;
    renderer1.toneMappingExposure = 1.1;
    renderer1.shadowMap.enabled = true;
    renderer1.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene1 = new THREE.Scene();
    scene1.background = new THREE.Color(0x070b10);
    scene1.fog = new THREE.FogExp2(0x070b10, 0.03);

    const pmrem1 = new THREE.PMREMGenerator(renderer1);
    scene1.environment = pmrem1.fromScene(new RoomEnvironment(), 0.04).texture;
    scene1.environmentIntensity = 0.72;

    const camera1 = new THREE.PerspectiveCamera(42, wrap1.clientWidth / canvas1.clientHeight, 0.1, 120);
    camera1.position.set(-15, 6.2, 13.5);

    const controls1 = new OrbitControls(camera1, canvas1);
    controls1.enableDamping = true;
    controls1.target.set(-21, 2.1, 0);

    const amb1 = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
    scene1.add(amb1);
    const dir1 = new THREE.DirectionalLight(0xffffff, 2.0);
    dir1.position.set(10, 18, 12);
    dir1.castShadow = true;
    scene1.add(dir1);

    const craneSpot1 = new THREE.PointLight(0x38bdf8, 4.5, 11);
    scene1.add(craneSpot1);

    const dryerLight1 = new THREE.PointLight(0xf97316, 4.2, 9);
    dryerLight1.position.set(STATION_X[5], 1.15, 0);
    scene1.add(dryerLight1);

    const zincKettleLight1 = new THREE.PointLight(0xff8c1a, 8.5, 13);
    zincKettleLight1.position.set(STATION_X[6], 1.8, 0);
    scene1.add(zincKettleLight1);

    const floor1 = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 90),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.2 })
    );
    floor1.rotation.x = -Math.PI / 2; floor1.receiveShadow = true;
    scene1.add(floor1);

    [-4.2, 4.2].forEach(zPos => {
      const runway = new THREE.Mesh(new THREE.BoxGeometry(54, 0.3, 0.28), railMat);
      runway.position.set(0, 6.2, zPos);
      scene1.add(runway);
    });

    // 01: Mesa de armado + Operarios colocando lingas y perchas
    const armTable1 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.85, 2.4), tankWallMat);
    armTable1.position.set(STATION_X[0], 0.425, 0);
    armTable1.castShadow = true;
    armTable1.receiveShadow = true;
    scene1.add(armTable1);

    const workerArm1 = createWorker({ helmetColor: 0xfacc15 });
    workerArm1.root.position.set(STATION_X[0] - 0.78, 0, 1.52);
    workerArm1.root.rotation.y = Math.PI;
    scene1.add(workerArm1.root);

    const workerArm2 = createWorker({ helmetColor: 0xfacc15 });
    workerArm2.root.position.set(STATION_X[0] + 0.82, 0, -1.52);
    workerArm2.root.rotation.y = 0;
    scene1.add(workerArm2.root);

    // 02: Desengrase, 03: Decapado, 04: Enjuague con agua, 05: Fluxado
    const tankDegrease1 = buildDetailedTank(STATION_X[1], 0x0284c7, 0x0ea5e9, 0.34);
    const tankPickle1 = buildDetailedTank(STATION_X[2], 0x059669, 0x10b981, 0.36);
    const tankRinse1 = buildDetailedTank(STATION_X[3], 0x06b6d4, 0x22d3ee, 0.30);
    const tankFlux1 = buildDetailedTank(STATION_X[4], 0xd97706, 0xf59e0b, 0.32);
    scene1.add(tankDegrease1.group, tankPickle1.group, tankRinse1.group, tankFlux1.group);

    // 06: Secado térmico con paneles laterales radiantes
    const heaters1 = [];
    [-1.55, 1.55].forEach(dz => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.55, 0.24), tankWallMat);
      panel.position.set(STATION_X[5], 0.775, dz);
      panel.castShadow = true;
      panel.receiveShadow = true;
      const heaterMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 });
      const heater = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.46, 0.06),
        heaterMat
      );
      heater.position.set(STATION_X[5], 0.82, dz > 0 ? dz - 0.14 : dz + 0.14);
      heaters1.push(heaterMat);
      scene1.add(panel, heater);
    });

    // 07: Batea de Zinc Fundido 450°C
    const zincTank1 = buildDetailedTank(STATION_X[6], 0xf8fafc, 0xf59e0b, 0.72, true);
    scene1.add(zincTank1.group);

    // 08: Inspección, limado de rebarbas y laboratorio ASTM E 376
    const inspectBench1 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.85, 2.4), tankWallMat);
    inspectBench1.position.set(STATION_X[7], 0.425, 0);
    inspectBench1.castShadow = true;
    inspectBench1.receiveShadow = true;
    scene1.add(inspectBench1);

    // Operario 1 en Inspección: limando rebarbas en el perfil IPE con lima manual
    const workerFile1 = createWorker({ helmetColor: 0xfacc15 });
    workerFile1.root.position.set(STATION_X[7] - 0.55, 0, 1.48);
    workerFile1.root.rotation.y = Math.PI;
    const handFileMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.025, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.35 })
    );
    handFileMesh.position.set(0, -0.31, 0.14);
    const fileHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.02, 0.13, 8),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.6 })
    );
    fileHandle.rotation.x = Math.PI / 2;
    fileHandle.position.set(0, -0.31, -0.12);
    workerFile1.rightArm.elbow.add(handFileMesh, fileHandle);
    scene1.add(workerFile1.root);

    // Chispas/virutas sutiles al limar en estación 08
    const fileSparks = [];
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const sparkGeo = new THREE.SphereGeometry(0.022, 6, 6);
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.visible = false;
      scene1.add(sp);
      fileSparks.push({ mesh: sp, phase: i * 0.63 });
    }

    // Operario 2 en Inspección: inspector QC con casco blanco, medidor magnético y planilla
    const workerQC1 = createWorker({ helmetColor: 0xf8fafc });
    workerQC1.root.position.set(STATION_X[7] + 0.72, 0, 1.52);
    workerQC1.root.rotation.y = Math.PI - 0.22;
    const clipboard1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.02, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
    );
    clipboard1.position.set(0, -0.31, 0.12);
    workerQC1.leftArm.elbow.add(clipboard1);
    const gauge1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.05, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.4 })
    );
    gauge1.position.set(0, -0.31, 0.08);
    workerQC1.rightArm.elbow.add(gauge1);
    scene1.add(workerQC1.root);

    const probeArm1 = new THREE.Group();
    probeArm1.position.set(STATION_X[7], 1.45, -0.95);
    const probeSensor1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.05, 0.55, 16),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.7 })
    );
    probeSensor1.position.y = 0.25;
    probeArm1.add(probeSensor1);
    scene1.add(probeArm1);

    // Puente grúa, lingas con grilletes y perfil IPE
    const gantryGroup1 = new THREE.Group();
    gantryGroup1.position.set(STATION_X[0], 0, 0);
    const bridgeBeam1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.45, 9.0),
      new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.65, roughness: 0.35 })
    );
    bridgeBeam1.position.set(0, 6.45, 0); bridgeBeam1.castShadow = true;
    gantryGroup1.add(bridgeBeam1);

    const hoistGroup1 = new THREE.Group();
    hoistGroup1.position.set(0, 2.65, 0);
    const beamMat1 = new THREE.MeshStandardMaterial({
      map: rustTex, bumpMap: rustTex, bumpScale: 0.025,
      color: 0xb87348, metalness: 0.45, roughness: 0.82
    });
    const topFlange1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.85), beamMat1); topFlange1.position.y = 0.34; topFlange1.castShadow = true;
    const botFlange1 = topFlange1.clone(); botFlange1.position.y = -0.34;
    const web1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.58, 0.1), beamMat1); web1.castShadow = true;
    hoistGroup1.add(topFlange1, botFlange1, web1);
    for (const rx of [-0.9, 0, 0.9]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.58, 0.72), beamMat1);
      rib.position.set(rx, 0, 0); rib.castShadow = true;
      hoistGroup1.add(rib);
    }

    // Grilletes y lingas enganchadas alrededor del perfil IPE
    const shackleMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 });
    for (const sx of [-0.85, 0.85]) {
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.026, 10, 18), shackleMat);
      shackle.position.set(sx, 0.44, 0);
      const slingStrap = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.76, 0.92),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.65, metalness: 0.2 })
      );
      slingStrap.position.set(sx, 0, 0);
      hoistGroup1.add(shackle, slingStrap);
    }
    gantryGroup1.add(hoistGroup1);

    const cableGeo1 = new THREE.CylinderGeometry(0.025, 0.025, 1, 8);
    const cableL1 = new THREE.Mesh(cableGeo1, cableMat); cableL1.position.x = -0.85;
    const cableR1 = new THREE.Mesh(cableGeo1, cableMat); cableR1.position.x = 0.85;
    gantryGroup1.add(cableL1, cableR1);
    scene1.add(gantryGroup1);

    // Con "reducir movimiento" activado, el recorrido arranca pausado (el visitante
    // puede reproducirlo igual con el botón). Ver animations.css / prefers-reduced-motion.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const STRUCTURES_STEPS = [
      { short: 'Armado', badge: 'LÍNEA 01 · ESTACIÓN 01 / 08', title: '01. Armado, colgado y venteo', temp: 'AMBIENTE', cycle: '10 – 15 MIN', norm: 'ASTM A 385', effect: 'Operarios enganchan las lingas y grilletes en el perfil IPE y verifican orificios de drenaje y venteo.', desc: 'Revisión contra planos, verificación de orificios de venteo/drenaje en cuerpos cerrados y colgado seguro en lingas y perchas para libre circulación del zinc.', critical: 'Evitar bolsas de aire o ácido', surface: 'Acero crudo / calamina', dipY: 1.32, mat: { tex: rustTex, color: 0xb87348, metal: 0.45, rough: 0.82, emissive: 0.0 } },
      { short: 'Desengrase', badge: 'LÍNEA 01 · ESTACIÓN 02 / 08', title: '02. Desengrase alcalino', temp: '60 °C – 70 °C', cycle: '15 – 20 MIN', norm: 'ASTM A 123', effect: 'Inmersión en baño alcalino tibio: remoción de aceites, grasas y residuos orgánicos.', desc: 'Eliminación química de grasas y aceites superficiales que impedirían el mojado uniforme del acero.', critical: 'Superficie 100% libre de grasa', surface: 'Acero desengrasado', dipY: 1.48, mat: { tex: rustTex, color: 0x8c583a, metal: 0.52, rough: 0.68, emissive: 0.0 } },
      { short: 'Decapado', badge: 'LÍNEA 01 · ESTACIÓN 03 / 08', title: '03. Decapado ácido (HCl)', temp: 'AMBIENTE · HCl', cycle: '20 – 35 MIN', norm: 'ASTM A 123', effect: 'Disolución química del óxido y cascarilla antes del enjuague con agua.', desc: 'Inmersión en ácido clorhídrico para remover óxido ferroso y calamina de laminación.', critical: 'Remoción total de óxido', surface: 'Acero decapado con residuo ácido', dipY: 1.48, mat: { tex: null, color: 0x57677a, metal: 0.68, rough: 0.58, emissive: 0.0 } },
      { short: 'Enjuague', badge: 'LÍNEA 01 · ESTACIÓN 04 / 08', title: '04. Enjuague con agua', temp: 'AMBIENTE · AGUA', cycle: '3 – 6 MIN', norm: 'CONTROL PROCESO', effect: 'Lavado con agua para arrastrar restos de ácido y sales de hierro antes del fluxado.', desc: 'Tina de enjuague con agua tras el decapado ácido para evitar contaminar el baño de flux ni arrastrar sales.', critical: 'Arrastre de ácido y sales', surface: 'Acero enjuagado gris mate', dipY: 1.48, mat: { tex: null, color: 0x64748b, metal: 0.72, rough: 0.54, emissive: 0.0 } },
      { short: 'Fluxado', badge: 'LÍNEA 01 · ESTACIÓN 05 / 08', title: '05. Fluxado (Cloruro Zn/NH4)', temp: '55 °C – 65 °C', cycle: '3 – 5 MIN', norm: 'ASTM B 6', effect: 'Película protectora que evita la re-oxidación y prepara el acero para el baño de zinc.', desc: 'Baño de cloruro de zinc y amonio que limpia micro-óxidos residuales y protege la superficie hasta el crisol.', critical: 'Cobertura previa al zinc', surface: 'Película fluxada protectora', dipY: 1.48, mat: { tex: null, color: 0x94a3b8, metal: 0.78, rough: 0.45, emissive: 0.04 } },
      { short: 'Secado', badge: 'LÍNEA 01 · ESTACIÓN 06 / 08', title: '06. Secado térmico controlado', temp: '100 °C – 120 °C', cycle: '8 – 12 MIN', norm: 'SEGURIDAD PLANTA', effect: 'Eliminación completa de humedad antes de sumergir en el zinc fundido a 450 °C.', desc: 'Secado con paneles radiantes para evitar salpicaduras térmicas al ingresar a la batea de zinc.', critical: 'Humedad cero antes del baño', surface: 'Acero precalentado seco', dipY: 1.25, mat: { tex: null, color: 0xa8b3c2, metal: 0.82, rough: 0.4, emissive: 0.14 } },
      { short: 'Zinc 450°C', badge: 'LÍNEA 01 · ESTACIÓN 07 / 08', title: '07. Inmersión en zinc fundido (450 °C)', temp: '445 °C – 455 °C', cycle: '4 – 8 MIN', norm: 'ASTM A 123', effect: 'Inmersión en batea de zinc 99,99%: aleación metalúrgica Fe-Zn y recubrimiento protector.', desc: 'Inmersión en zinc fundido a 450 °C formando capas intermetálicas adheridas al acero.', critical: 'Inmersión y extracción controlada', surface: 'Recubrimiento de zinc fundido', dipY: 1.45, mat: { tex: spangleTex, color: 0xf8fafc, metal: 0.95, rough: 0.16, emissive: 0.36 } },
      { short: 'Inspección', badge: 'LÍNEA 01 · ESTACIÓN 08 / 08', title: '08. Inspección, limado y laboratorio ASTM', temp: 'AMBIENTE · CERT.', cycle: 'CONTROL FINAL', norm: 'ASTM E 376 / A 780', effect: 'Operarios liman rebarbas del recubrimiento y miden espesor magnético para certificación ASTM.', desc: 'Repaso manual de gotas y rebarbas de zinc, control visual de adherencia y medición certificada de espesor en micrones.', critical: 'Certificación ASTM E 376', surface: 'Galvanizado Spangle Certificado', dipY: 1.32, mat: { tex: spangleTex, color: 0xf8fafc, metal: 0.96, rough: 0.13, emissive: 0.0 } }
    ];

    let active1 = 0, isPlaying1 = !reduceMotion, camMode1 = 'follow', stepTimer1 = 0;
    const timeline1El = document.getElementById('timeline-stations');

    function applyStep1(idx) {
      active1 = (idx + STRUCTURES_STEPS.length) % STRUCTURES_STEPS.length;
      stepTimer1 = 0;
      const s = STRUCTURES_STEPS[active1];
      document.getElementById('hud-step-badge').textContent = s.badge.replace(/^LÍNEA \d+ · /, '');
      document.getElementById('hud-step-title').textContent = s.title;
      document.getElementById('hud-step-effect').textContent = s.effect;
      document.getElementById('hud-temp').textContent = s.temp;
      document.getElementById('hud-cycle').textContent = s.cycle;
      document.getElementById('hud-norm').textContent = s.norm;
      document.getElementById('detail-desc').textContent = s.desc;
      document.getElementById('detail-critical').textContent = s.critical;
      document.getElementById('detail-surface').textContent = s.surface;

      beamMat1.map = s.mat.tex;
      beamMat1.bumpMap = s.mat.tex;
      beamMat1.color.setHex(s.mat.color);
      beamMat1.metalness = s.mat.metal;
      beamMat1.roughness = s.mat.rough;
      beamMat1.emissiveIntensity = s.mat.emissive;
      beamMat1.needsUpdate = true;

      [...timeline1El.children].forEach((b, i) => {
        b.classList.toggle('is-on', i === active1);
        b.setAttribute('aria-pressed', i === active1 ? 'true' : 'false');
      });
      syncUI();
    }

    STRUCTURES_STEPS.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sim-step';
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `<span class="sim-step__idx">0${i + 1} · ${s.temp.split('·')[0].trim()}</span><span class="sim-step__name">${s.short}</span>`;
      btn.addEventListener('click', () => applyStep1(i));
      timeline1El.appendChild(btn);
    });
    applyStep1(0);

    const btnPlay1 = document.getElementById('btn-play-1');
    function setPlaying1(v) {
      isPlaying1 = v;
      btnPlay1.textContent = v ? 'Pausar' : 'Reproducir';
      btnPlay1.setAttribute('aria-pressed', String(v));
    }
    setPlaying1(isPlaying1);
    btnPlay1.addEventListener('click', () => setPlaying1(!isPlaying1));
    document.getElementById('btn-prev-1').addEventListener('click', () => applyStep1(active1 - 1));
    document.getElementById('btn-next-1').addEventListener('click', () => applyStep1(active1 + 1));

    function markCam1(mode) {
      document.querySelectorAll('[data-cam1]').forEach(b => {
        const on = b.dataset.cam1 === mode;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    document.querySelectorAll('[data-cam1]').forEach(btn => {
      btn.addEventListener('click', () => {
        camMode1 = btn.dataset.cam1;
        markCam1(camMode1);
        if (camMode1 === 'overview') {
          camera1.position.set(0, 8.6, 17.6); controls1.target.set(0, 2.3, 0);
        } else if (camMode1 === 'dry') {
          applyStep1(5);
          camera1.position.set(STATION_X[5] + 3.8, 3.8, 6.8); controls1.target.set(STATION_X[5], 1.2, 0);
        } else if (camMode1 === 'zinc') {
          applyStep1(6);
          camera1.position.set(STATION_X[6] + 4.5, 4.4, 7.5); controls1.target.set(STATION_X[6], 1.8, 0);
        }
      });
    });

    // =========================================================================
    // LÍNEA 02 · CENTRIFUGADO EN CESTA (8 ESTACIONES)
    // =========================================================================
    const wrap2 = document.getElementById('centrifuge-3d-wrap');
    const canvas2 = document.getElementById('centrifuge-canvas');
    const renderer2 = new THREE.WebGLRenderer({ canvas: canvas2, antialias: true, powerPreference: 'high-performance' });
    renderer2.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer2.setSize(wrap2.clientWidth, canvas2.clientHeight, false);
    renderer2.toneMapping = THREE.ACESFilmicToneMapping;
    renderer2.toneMappingExposure = 1.1;
    renderer2.shadowMap.enabled = true;
    renderer2.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene2 = new THREE.Scene();
    scene2.background = new THREE.Color(0x070b10);
    scene2.fog = new THREE.FogExp2(0x070b10, 0.03);

    const pmrem2 = new THREE.PMREMGenerator(renderer2);
    scene2.environment = pmrem2.fromScene(new RoomEnvironment(), 0.04).texture;
    scene2.environmentIntensity = 0.72;

    const camera2 = new THREE.PerspectiveCamera(42, wrap2.clientWidth / canvas2.clientHeight, 0.1, 120);
    camera2.position.set(-15, 6.2, 13.5);

    const controls2 = new OrbitControls(camera2, canvas2);
    controls2.enableDamping = true;
    controls2.target.set(-21, 2.1, 0);

    scene2.add(new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 0.9));
    const dir2 = new THREE.DirectionalLight(0xffffff, 2.0);
    dir2.position.set(10, 18, 12); dir2.castShadow = true;
    scene2.add(dir2);

    const craneSpot2 = new THREE.PointLight(0xfbbf24, 3.8, 11);
    scene2.add(craneSpot2);

    const dryerLight2 = new THREE.PointLight(0xf97316, 4.5, 9);
    dryerLight2.position.set(STATION_X[4], 1.15, 0);
    scene2.add(dryerLight2);

    const zincKettleLight2 = new THREE.PointLight(0xff8c1a, 8.5, 13);
    zincKettleLight2.position.set(STATION_X[5], 1.8, 0);
    scene2.add(zincKettleLight2);

    const floor2 = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 90),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.2 })
    );
    floor2.rotation.x = -Math.PI / 2; floor2.receiveShadow = true;
    scene2.add(floor2);

    [-4.2, 4.2].forEach(zPos => {
      const runway = new THREE.Mesh(new THREE.BoxGeometry(54, 0.3, 0.28), railMat);
      runway.position.set(0, 6.2, zPos);
      scene2.add(runway);
    });

    const loadStand2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 2.2), tankWallMat);
    loadStand2.position.set(STATION_X[0], 0.425, 0);
    loadStand2.castShadow = true;
    loadStand2.receiveShadow = true;
    scene2.add(loadStand2);

    const tankDegrease2 = buildDetailedTank(STATION_X[1], 0x0284c7, 0x0ea5e9, 0.34);
    const tankPickle2 = buildDetailedTank(STATION_X[2], 0x059669, 0x10b981, 0.36);
    const tankFlux2 = buildDetailedTank(STATION_X[3], 0xd97706, 0xf59e0b, 0.32);
    scene2.add(tankDegrease2.group, tankPickle2.group, tankFlux2.group);

    // 05: Secado térmico de cesta con paneles laterales y luces calefactoras naranjas
    const heaters2 = [];
    [-1.45, 1.45].forEach(dz => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.55, 0.24), tankWallMat);
      panel.position.set(STATION_X[4], 0.775, dz);
      panel.castShadow = true;
      panel.receiveShadow = true;
      const heaterMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 });
      const heater = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 0.46, 0.06),
        heaterMat
      );
      heater.position.set(STATION_X[4], 0.82, dz > 0 ? dz - 0.14 : dz + 0.14);
      heaters2.push(heaterMat);
      scene2.add(panel, heater);
    });

    const zincTank2 = buildDetailedTank(STATION_X[5], 0xf8fafc, 0xf59e0b, 0.72, true);
    scene2.add(zincTank2.group);

    // Tambor / Campana de máquina centrífuga en Estación 07
    const centrifugeDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 1.65, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.75, roughness: 0.3, side: THREE.DoubleSide })
    );
    centrifugeDrum.position.set(STATION_X[6], 1.55, 0);
    scene2.add(centrifugeDrum);

    // Bandeja/tolva baja al ras del piso donde se vuelcan los bulones recién centrifugados
    const dumpTray2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.26, 2.2), tankWallMat);
    dumpTray2.position.set(STATION_X[7] - 1.1, 0.13, 0);
    dumpTray2.receiveShadow = true;
    const dumpRim2 = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.08, 2.3), tankRimMat);
    dumpRim2.position.set(STATION_X[7] - 1.1, 0.28, 0);
    scene2.add(dumpTray2, dumpRim2);

    // Montón de bulones galvanizados volcados sobre la bandeja al piso
    const dumpedBoltsGroup = new THREE.Group();
    dumpedBoltsGroup.position.set(STATION_X[7] - 1.1, 0.32, 0);
    const galvBoltMat = new THREE.MeshStandardMaterial({
      map: spangleTex, color: 0xf8fafc, metalness: 0.94, roughness: 0.16
    });
    const smallBoltGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.18, 6);
    for (let i = 0; i < 42; i++) {
      const b = new THREE.Mesh(smallBoltGeo, galvBoltMat);
      const rx = ((i * 73) % 100) / 100 * 2.2 - 1.1;
      const rz = ((i * 41) % 100) / 100 * 1.3 - 0.65;
      const ry = Math.max(0, 0.14 - (Math.abs(rx) * 0.07 + Math.abs(rz) * 0.08));
      b.position.set(rx, ry, rz);
      b.rotation.set(Math.PI / 2 + (i % 5) * 0.2, i * 0.7, (i % 3) * 0.4);
      b.castShadow = true;
      dumpedBoltsGroup.add(b);
    }
    scene2.add(dumpedBoltsGroup);

    // Cajón metálico de lote aprobado en estación 08
    const approvedBin2 = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.55, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x059669, metalness: 0.65, roughness: 0.35 })
    );
    approvedBin2.position.set(STATION_X[7] + 1.35, 0.275, 0);
    approvedBin2.castShadow = true;
    scene2.add(approvedBin2);

    // Operario 1 agachado junto a la bandeja de volcado al piso revisando roscas con calibrador
    const workerFloorCheck2 = createWorker({ helmetColor: 0xfacc15, crouched: true });
    workerFloorCheck2.root.position.set(STATION_X[7] - 1.25, 0, 1.42);
    workerFloorCheck2.root.rotation.y = Math.PI;
    const heldBolt2 = new THREE.Mesh(smallBoltGeo, galvBoltMat);
    heldBolt2.position.set(0, -0.31, 0.06);
    workerFloorCheck2.leftArm.elbow.add(heldBolt2);
    const ringGauge2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.06, 0.018, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.85, roughness: 0.25 })
    );
    ringGauge2.position.set(0, -0.31, 0.06);
    workerFloorCheck2.rightArm.elbow.add(ringGauge2);
    scene2.add(workerFloorCheck2.root);

    // Operario 2 en estación 08 validando lote con gesto de aprobación y clasificando al cajón
    const workerApprove2 = createWorker({ helmetColor: 0xf8fafc });
    workerApprove2.root.position.set(STATION_X[7] + 0.55, 0, 1.38);
    workerApprove2.root.rotation.y = Math.PI - 0.35;
    scene2.add(workerApprove2.root);

    // Puente grúa + Cesta cilíndrica perforada con bulones
    const gantryGroup2 = new THREE.Group();
    gantryGroup2.position.set(STATION_X[0], 0, 0);
    const bridgeBeam2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.45, 9.0),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.35 })
    );
    bridgeBeam2.position.set(0, 6.45, 0); bridgeBeam2.castShadow = true;
    gantryGroup2.add(bridgeBeam2);

    const hoistGroup2 = new THREE.Group();
    hoistGroup2.position.set(0, 2.65, 0);

    const basketGroup = new THREE.Group();
    const basketMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8, metalness: 0.85, roughness: 0.3, wireframe: true
    });
    const basketCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.65, 0.95, 20, 3), basketMat);
    basketCyl.castShadow = true;
    basketGroup.add(basketCyl);

    const boltMat = new THREE.MeshStandardMaterial({
      map: rustTex, color: 0xb87348, metalness: 0.55, roughness: 0.72
    });
    const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.22, 6);
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const rad = 0.15 + ((i * 37) % 10) * 0.042;
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.position.set(Math.cos(ang) * rad, -0.15 + ((i * 19) % 7) * 0.06, Math.sin(ang) * rad);
      bolt.rotation.set(i * 0.5, i * 0.8, 0);
      basketGroup.add(bolt);
    }
    hoistGroup2.add(basketGroup);
    gantryGroup2.add(hoistGroup2);

    const cable2 = new THREE.Mesh(cableGeo1, cableMat);
    gantryGroup2.add(cable2);
    scene2.add(gantryGroup2);

    const CENTRIFUGE_STEPS = [
      { short: 'Carga cesta', badge: 'LÍNEA 02 · ESTACIÓN 01 / 08', title: '01. Carga de cesta y bulonería', temp: 'AMBIENTE', cycle: '5 – 10 MIN', norm: 'ASTM A 153', effect: 'Cesta metálica perforada cargada con bulones, tuercas y piezas roscadas de acero crudo.', desc: 'Carga uniforme de bulonería y herrajes en canasto metálico de alta circulación para garantizar contacto homogéneo con los baños.', critical: 'Carga equilibrada en cesta', surface: 'Bulones de acero crudo', dipY: 1.75, spinSpeed: 0.4, mat: { tex: rustTex, color: 0xb87348, metal: 0.55, rough: 0.72, emissive: 0.0 } },
      { short: 'Desengrase', badge: 'LÍNEA 02 · ESTACIÓN 02 / 08', title: '02. Desengrase alcalino', temp: '60 °C – 70 °C', cycle: '10 – 15 MIN', norm: 'ASTM A 153', effect: 'Eliminación de aceites de roscado y grasas en baño alcalino.', desc: 'Remoción de lubricantes de taller y grasas adheridas en roscas y cavidades.', critical: 'Limpieza interna de roscas', surface: 'Roscas desengrasadas', dipY: 1.52, spinSpeed: 0.5, mat: { tex: rustTex, color: 0x8c583a, metal: 0.6, rough: 0.62, emissive: 0.0 } },
      { short: 'Decapado', badge: 'LÍNEA 02 · ESTACIÓN 03 / 08', title: '03. Decapado ácido (HCl)', temp: 'AMBIENTE · HCl', cycle: '15 – 25 MIN', norm: 'ASTM A 153', effect: 'Remoción de óxido y cascarilla en filetes y cabezas.', desc: 'Decapado en solución ácida dejando el acero base limpio para el fluxado.', critical: 'Sin residuos de óxido en filetes', surface: 'Acero decapado', dipY: 1.52, spinSpeed: 0.5, mat: { tex: null, color: 0x57677a, metal: 0.72, rough: 0.52, emissive: 0.0 } },
      { short: 'Fluxado', badge: 'LÍNEA 02 · ESTACIÓN 04 / 08', title: '04. Fluxado (Cloruro Zn/NH4)', temp: '55 °C – 65 °C', cycle: '3 – 5 MIN', norm: 'ASTM B 6', effect: 'Película protectora previa al baño de zinc fundido.', desc: 'Inmersión en flux para asegurar adherencia uniforme del zinc.', critical: 'Película continua sin excesos', surface: 'Piezas fluxadas', dipY: 1.52, spinSpeed: 0.5, mat: { tex: null, color: 0x94a3b8, metal: 0.8, rough: 0.42, emissive: 0.04 } },
      { short: 'Secado', badge: 'LÍNEA 02 · ESTACIÓN 05 / 08', title: '05. Secado radiante de cesta', temp: '100 °C – 120 °C', cycle: '6 – 10 MIN', norm: 'SEGURIDAD PLANTA', effect: 'Secado con paneles radiantes laterales antes de ingresar al crisol a 450 °C.', desc: 'Eliminación total de humedad atrapada entre piezas roscadas.', critical: 'Humedad cero antes del zinc', surface: 'Cesta seca precalentada', dipY: 1.25, spinSpeed: 0.6, mat: { tex: null, color: 0xa8b3c2, metal: 0.84, rough: 0.36, emissive: 0.14 } },
      { short: 'Zinc 450°C', badge: 'LÍNEA 02 · ESTACIÓN 06 / 08', title: '06. Inmersión en zinc fundido (450 °C)', temp: '445 °C – 455 °C', cycle: '3 – 6 MIN', norm: 'ASTM A 153', effect: 'Inmersión de la cesta en zinc fundido a 450 °C.', desc: 'Reacción metalúrgica del zinc sobre cada bulón y tuerca antes del centrifugado.', critical: 'Inmersión homogénea', surface: 'Recubrimiento de zinc fundido', dipY: 1.48, spinSpeed: 1.4, mat: { tex: spangleTex, color: 0xf8fafc, metal: 0.95, rough: 0.16, emissive: 0.36 } },
      { short: 'Centrífuga', badge: 'LÍNEA 02 · ESTACIÓN 07 / 08', title: '07. Centrifugado y descarga al piso', temp: '440 °C · ROTACIÓN', cycle: '10 – 20 SEG', norm: 'ASTM A 153', effect: 'Giro centrífugo inmediato: expulsa el exceso de zinc y vuelca los bulones a la bandeja.', desc: 'La cesta gira a alta velocidad dentro de la campana centrífuga y descarga las piezas sobre la bandeja baja para su revisión inmediata.', critical: 'Expulsión rápida del exceso de zinc', surface: 'Roscas limpias y calibradas', dipY: 1.55, spinSpeed: 18.0, mat: { tex: spangleTex, color: 0xf8fafc, metal: 0.96, rough: 0.14, emissive: 0.25 } },
      { short: 'Revisión', badge: 'LÍNEA 02 · ESTACIÓN 08 / 08', title: '08. Revisión de rosca y aprobación ASTM', temp: 'AMBIENTE · CERT.', cycle: 'CONTROL FINAL', norm: 'ASTM A 153 / E 376', effect: 'Operarios revisan las piezas volcadas en el piso probando tuercas y aprobando el lote.', desc: 'Inspección manual de bulones recién descargados de la centrífuga con calibrador de rosca y clasificación en cajón certificado ASTM A 153.', critical: 'Libre paso de rosca y espesor ASTM', surface: 'Bulonería Certificada ASTM A 153', dipY: 1.75, spinSpeed: 0.4, mat: { tex: spangleTex, color: 0xf8fafc, metal: 0.96, rough: 0.13, emissive: 0.0 } }
    ];

    let active2 = 0, isPlaying2 = !reduceMotion, camMode2 = 'follow', stepTimer2 = 0;
    const timeline2El = document.getElementById('timeline-centrifuge');

    function applyStep2(idx) {
      active2 = (idx + CENTRIFUGE_STEPS.length) % CENTRIFUGE_STEPS.length;
      stepTimer2 = 0;
      const s = CENTRIFUGE_STEPS[active2];
      document.getElementById('hud2-step-badge').textContent = s.badge.replace(/^LÍNEA \d+ · /, '');
      document.getElementById('hud2-step-title').textContent = s.title;
      document.getElementById('hud2-step-effect').textContent = s.effect;
      document.getElementById('hud2-temp').textContent = s.temp;
      document.getElementById('hud2-cycle').textContent = s.cycle;
      document.getElementById('hud2-norm').textContent = s.norm;
      document.getElementById('detail2-desc').textContent = s.desc;
      document.getElementById('detail2-critical').textContent = s.critical;
      document.getElementById('detail2-surface').textContent = s.surface;

      boltMat.map = s.mat.tex;
      boltMat.bumpMap = s.mat.tex;
      boltMat.color.setHex(s.mat.color);
      boltMat.metalness = s.mat.metal;
      boltMat.roughness = s.mat.rough;
      boltMat.emissiveIntensity = s.mat.emissive;
      boltMat.needsUpdate = true;

      [...timeline2El.children].forEach((b, i) => {
        b.classList.toggle('is-on', i === active2);
        b.setAttribute('aria-pressed', i === active2 ? 'true' : 'false');
      });
      syncUI();
    }

    CENTRIFUGE_STEPS.forEach((s, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sim-step';
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `<span class="sim-step__idx${i === 6 ? ' sim-step__idx--hot' : ''}">0${i + 1} · ${s.temp.split('·')[0].trim()}</span><span class="sim-step__name">${s.short}</span>`;
      btn.addEventListener('click', () => applyStep2(i));
      timeline2El.appendChild(btn);
    });
    applyStep2(0);

    const btnPlay2 = document.getElementById('btn-play-2');
    function setPlaying2(v) {
      isPlaying2 = v;
      btnPlay2.textContent = v ? 'Pausar' : 'Reproducir';
      btnPlay2.setAttribute('aria-pressed', String(v));
    }
    setPlaying2(isPlaying2);
    btnPlay2.addEventListener('click', () => setPlaying2(!isPlaying2));
    document.getElementById('btn-prev-2').addEventListener('click', () => applyStep2(active2 - 1));
    document.getElementById('btn-next-2').addEventListener('click', () => applyStep2(active2 + 1));

    function markCam2(mode) {
      document.querySelectorAll('[data-cam2]').forEach(b => {
        const on = b.dataset.cam2 === mode;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    document.querySelectorAll('[data-cam2]').forEach(btn => {
      btn.addEventListener('click', () => {
        camMode2 = btn.dataset.cam2;
        markCam2(camMode2);
        if (camMode2 === 'overview') {
          camera2.position.set(0, 8.6, 17.6); controls2.target.set(0, 2.3, 0);
        } else if (camMode2 === 'dry') {
          applyStep2(4);
          camera2.position.set(STATION_X[4] + 3.8, 3.8, 6.8); controls2.target.set(STATION_X[4], 1.2, 0);
        } else if (camMode2 === 'spin') {
          applyStep2(6);
          camera2.position.set(STATION_X[6] + 4.2, 4.2, 7.2); controls2.target.set(STATION_X[6], 1.7, 0);
        }
      });
    });

    // Resize responsivo: el lienzo llena su contenedor (cambios de layout, giro del
    // teléfono y apertura/cierre de paneles se resuelven con el mismo observador).
    function fit1() {
      const w = wrap1.clientWidth, h = canvas1.clientHeight;
      if (!w || !h) return;
      camera1.aspect = w / h;
      camera1.updateProjectionMatrix();
      renderer1.setSize(w, h, false);
    }
    function fit2() {
      const w = wrap2.clientWidth, h = canvas2.clientHeight;
      if (!w || !h) return;
      camera2.aspect = w / h;
      camera2.updateProjectionMatrix();
      renderer2.setSize(w, h, false);
    }
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => { fit1(); fit2(); }).observe(document.body);
    } else {
      window.addEventListener('resize', () => { fit1(); fit2(); });
    }

    // Solo se dibuja el visor que está en pantalla: dos escenas 3D a la vez no deben
    // gastar batería ni GPU cuando el visitante está leyendo otra parte de la página.
    let vis1 = true, vis2 = true;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (e.target === wrap1) vis1 = e.isIntersecting;
          if (e.target === wrap2) vis2 = e.isIntersecting;
        });
      }, { rootMargin: '160px' });
      io.observe(wrap1);
      io.observe(wrap2);
    }

    // Loop de animación de ambas escenas 3D
    const clock = new THREE.Clock();
    const STEP_DURATION = 5.2;
    // Tope de cuadros: el recorrido es lento y no necesita 60 fps; así baja el consumo
    // de GPU y batería sin que se note en pantalla.
    const MIN_FRAME_MS = 1000 / 30;
    let lastRender1 = 0, lastRender2 = 0;

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // --- Actualizar Línea 01 ---
      if (isPlaying1) {
        stepTimer1 += dt;
        if (stepTimer1 >= STEP_DURATION) applyStep1(active1 + 1);
      }
      const prog1 = Math.min(stepTimer1 / STEP_DURATION, 1);
      const step1 = STRUCTURES_STEPS[active1];
      const targetX1 = STATION_X[active1];
      gantryGroup1.position.x += (targetX1 - gantryGroup1.position.x) * 0.08;
      const dist1 = Math.abs(targetX1 - gantryGroup1.position.x);

      let targetY1 = 2.65;
      const hudPhase1 = document.getElementById('hud-crane-phase');
      if (dist1 < 0.45) {
        if (prog1 < 0.78) {
          targetY1 = step1.dipY + Math.sin(elapsed * 2.5) * 0.025;
          hudPhase1.textContent = active1 === 6 ? 'INMERSIÓN EN ZINC 450 °C' : 'PROCESANDO EN ESTACIÓN';
        } else {
          targetY1 = 2.65;
          hudPhase1.textContent = 'IZANDO HACIA SIGUIENTE';
        }
      } else {
        hudPhase1.textContent = 'TRASLADANDO PUENTE GRÚA';
      }

      hoistGroup1.position.y += (targetY1 - hoistGroup1.position.y) * 0.085;
      craneSpot1.position.set(gantryGroup1.position.x, hoistGroup1.position.y + 1.5, 1.2);
      const topY1 = 6.25, botY1 = hoistGroup1.position.y + 0.4;
      const len1 = Math.max(0.4, topY1 - botY1);
      cableL1.scale.y = cableR1.scale.y = len1;
      cableL1.position.y = cableR1.position.y = botY1 + len1 * 0.5;

      // Animación operarios Estación 01 (colocando y ajustando lingas y grilletes en el perfil IPE)
      const isRigging1 = active1 === 0 && dist1 < 0.75;
      if (isRigging1) {
        workerArm1.torsoPivot.rotation.x = 0.24 + Math.sin(elapsed * 4.5) * 0.05;
        workerArm1.leftArm.shoulder.rotation.x = -1.05 + Math.sin(elapsed * 5.0) * 0.18;
        workerArm1.rightArm.shoulder.rotation.x = -1.05 - Math.sin(elapsed * 5.0) * 0.18;
        workerArm1.leftArm.elbow.rotation.x = -0.55;
        workerArm1.rightArm.elbow.rotation.x = -0.55;

        workerArm2.torsoPivot.rotation.x = 0.24 - Math.sin(elapsed * 4.2) * 0.05;
        workerArm2.leftArm.shoulder.rotation.x = -1.05 - Math.cos(elapsed * 4.8) * 0.18;
        workerArm2.rightArm.shoulder.rotation.x = -1.05 + Math.cos(elapsed * 4.8) * 0.18;
        workerArm2.leftArm.elbow.rotation.x = -0.55;
        workerArm2.rightArm.elbow.rotation.x = -0.55;
      } else {
        workerArm1.torsoPivot.rotation.x = 0.04;
        workerArm1.leftArm.shoulder.rotation.x = -0.15;
        workerArm1.rightArm.shoulder.rotation.x = -0.15;
        workerArm2.torsoPivot.rotation.x = 0.04;
        workerArm2.leftArm.shoulder.rotation.x = -0.15;
        workerArm2.rightArm.shoulder.rotation.x = -0.15;
      }

      // Intensificación térmica en estación de secado Línea 01
      const isDrying1 = active1 === 5 && dist1 < 0.6;
      const targetDry1 = isDrying1 ? 6.5 + Math.sin(elapsed * 6) * 0.7 : 2.2;
      dryerLight1.intensity += (targetDry1 - dryerLight1.intensity) * 0.12;
      heaters1.forEach(hMat => {
        hMat.emissiveIntensity = isDrying1 ? 2.1 + Math.sin(elapsed * 6) * 0.25 : 1.45;
      });

      // Animación operarios Estación 08 (limando rebarbas + control magnético ASTM E 376)
      const isInspect1 = active1 === 7 && dist1 < 0.75;
      if (isInspect1) {
        probeArm1.position.x = Math.sin(elapsed * 2.2) * 1.1;
        probeArm1.position.z = -0.25;

        const fileStroke = Math.sin(elapsed * 9.5);
        workerFile1.torsoPivot.rotation.x = 0.28 + fileStroke * 0.04;
        workerFile1.rightArm.shoulder.rotation.x = -0.95 + fileStroke * 0.28;
        workerFile1.rightArm.elbow.rotation.x = -0.65 - fileStroke * 0.22;
        workerFile1.leftArm.shoulder.rotation.x = -0.85;
        workerFile1.leftArm.elbow.rotation.x = -0.5;

        fileSparks.forEach(s => {
          const t = (elapsed * 3.2 + s.phase) % 1;
          s.mesh.visible = true;
          s.mesh.position.set(
            STATION_X[7] - 0.55 + Math.cos(s.phase * 5) * t * 0.35,
            1.45 + (0.18 * t - 0.45 * t * t),
            0.42 + t * 0.48
          );
        });

        workerQC1.headGroup.rotation.x = Math.sin(elapsed * 3.5) * 0.16;
        workerQC1.leftArm.shoulder.rotation.x = -0.75;
        workerQC1.leftArm.elbow.rotation.x = -0.85;
        workerQC1.rightArm.shoulder.rotation.x = -0.95 + Math.sin(elapsed * 2.4) * 0.22;
        workerQC1.rightArm.elbow.rotation.x = -0.55;
      } else {
        probeArm1.position.z += (-0.95 - probeArm1.position.z) * 0.08;
        workerFile1.torsoPivot.rotation.x = 0.05;
        workerFile1.rightArm.shoulder.rotation.x = -0.2;
        workerFile1.leftArm.shoulder.rotation.x = -0.2;
        fileSparks.forEach(s => { s.mesh.visible = false; });
        workerQC1.headGroup.rotation.x = 0;
        workerQC1.rightArm.shoulder.rotation.x = -0.2;
      }

      tankDegrease1.liqTex.offset.y = -elapsed * 0.03;
      tankPickle1.liqTex.offset.x = elapsed * 0.025;
      tankRinse1.liqTex.offset.x = -elapsed * 0.02;
      tankFlux1.liqTex.offset.y = elapsed * 0.02;
      zincTank1.liqTex.offset.x = elapsed * 0.04;
      zincKettleLight1.intensity = 8.5 + Math.sin(elapsed * 5.0) * 1.3;

      if (camMode1 === 'follow') {
        controls1.target.lerp(new THREE.Vector3(gantryGroup1.position.x, 2.0, 0), 0.07);
        camera1.position.lerp(new THREE.Vector3(gantryGroup1.position.x + 2.0, 4.9, 10.2), 0.05);
      }
      controls1.update();
      const now1 = performance.now();
      if (vis1 && !document.hidden && line !== 'roscada' && now1 - lastRender1 >= MIN_FRAME_MS) {
        lastRender1 = now1;
        renderer1.render(scene1, camera1);
      }

      // --- Actualizar Línea 02 ---
      if (isPlaying2) {
        stepTimer2 += dt;
        if (stepTimer2 >= STEP_DURATION) applyStep2(active2 + 1);
      }
      const prog2 = Math.min(stepTimer2 / STEP_DURATION, 1);
      const step2 = CENTRIFUGE_STEPS[active2];
      const targetX2 = STATION_X[active2];
      gantryGroup2.position.x += (targetX2 - gantryGroup2.position.x) * 0.08;
      const dist2 = Math.abs(targetX2 - gantryGroup2.position.x);

      let targetY2 = 2.65;
      const hudPhase2 = document.getElementById('hud2-crane-phase');
      if (dist2 < 0.45) {
        if (prog2 < 0.78) {
          targetY2 = step2.dipY + Math.sin(elapsed * 2.5) * 0.025;
          hudPhase2.textContent = active2 === 6 ? 'CENTRIFUGANDO A ALTA RPM' : 'PROCESANDO EN ESTACIÓN';
        } else {
          targetY2 = 2.65;
          hudPhase2.textContent = 'IZANDO HACIA SIGUIENTE';
        }
      } else {
        hudPhase2.textContent = 'TRASLADANDO PUENTE GRÚA';
      }

      hoistGroup2.position.y += (targetY2 - hoistGroup2.position.y) * 0.085;
      craneSpot2.position.set(gantryGroup2.position.x, hoistGroup2.position.y + 1.5, 1.2);
      basketGroup.rotation.y += dt * step2.spinSpeed;
      if (active2 === 6 && dist2 < 0.5) centrifugeDrum.rotation.y += dt * 14.0;

      // Intensificación térmica en estación de secado Línea 02
      const isDrying2 = active2 === 4 && dist2 < 0.6;
      const targetDry2 = isDrying2 ? 6.5 + Math.sin(elapsed * 6) * 0.7 : 2.2;
      dryerLight2.intensity += (targetDry2 - dryerLight2.intensity) * 0.12;
      heaters2.forEach(hMat => {
        hMat.emissiveIntensity = isDrying2 ? 2.1 + Math.sin(elapsed * 6) * 0.25 : 1.45;
      });

      // Animación volcado de centrífuga y operarios revisando piezas en bandeja al piso (Estación 07 y 08)
      const isCentrifugeOrReview2 = (active2 === 6 || active2 === 7) && dist2 < 0.85;
      if (active2 === 6 && dist2 < 0.6 && prog2 > 0.45) {
        basketGroup.rotation.z = Math.sin((prog2 - 0.45) * Math.PI * 1.8) * 0.68;
      } else {
        basketGroup.rotation.z += (0 - basketGroup.rotation.z) * 0.12;
      }

      if (isCentrifugeOrReview2) {
        workerFloorCheck2.torsoPivot.rotation.x = 0.48 + Math.sin(elapsed * 3.0) * 0.06;
        workerFloorCheck2.leftArm.shoulder.rotation.x = -0.85;
        workerFloorCheck2.leftArm.elbow.rotation.x = -0.75;
        workerFloorCheck2.rightArm.shoulder.rotation.x = -0.88 + Math.sin(elapsed * 5.5) * 0.15;
        workerFloorCheck2.rightArm.elbow.rotation.x = -0.78 - Math.sin(elapsed * 5.5) * 0.18;
        workerFloorCheck2.headGroup.rotation.x = 0.15;

        workerApprove2.headGroup.rotation.x = Math.sin(elapsed * 4.0) * 0.18;
        workerApprove2.rightArm.shoulder.rotation.x = -1.15 + Math.sin(elapsed * 3.2) * 0.16;
        workerApprove2.rightArm.elbow.rotation.x = -0.75;
        workerApprove2.leftArm.shoulder.rotation.x = -0.55 + Math.cos(elapsed * 2.5) * 0.22;
      } else {
        workerFloorCheck2.torsoPivot.rotation.x = 0.42;
        workerFloorCheck2.leftArm.shoulder.rotation.x = -0.45;
        workerFloorCheck2.rightArm.shoulder.rotation.x = -0.45;
        workerApprove2.headGroup.rotation.x = 0;
        workerApprove2.rightArm.shoulder.rotation.x = -0.2;
        workerApprove2.leftArm.shoulder.rotation.x = -0.2;
      }

      const topY2 = 6.25, botY2 = hoistGroup2.position.y + 0.48;
      const len2 = Math.max(0.4, topY2 - botY2);
      cable2.scale.y = len2;
      cable2.position.y = botY2 + len2 * 0.5;

      tankDegrease2.liqTex.offset.y = -elapsed * 0.03;
      tankPickle2.liqTex.offset.x = elapsed * 0.025;
      tankFlux2.liqTex.offset.y = elapsed * 0.02;
      zincTank2.liqTex.offset.x = elapsed * 0.04;
      zincKettleLight2.intensity = 8.5 + Math.sin(elapsed * 5.0) * 1.3;

      if (camMode2 === 'follow') {
        controls2.target.lerp(new THREE.Vector3(gantryGroup2.position.x, 2.0, 0), 0.07);
        camera2.position.lerp(new THREE.Vector3(gantryGroup2.position.x + 2.0, 4.9, 10.2), 0.05);
      }
      controls2.update();
      const now2 = performance.now();
      if (vis2 && !document.hidden && line !== 'estructural' && now2 - lastRender2 >= MIN_FRAME_MS) {
        lastRender2 = now2;
        renderer2.render(scene2, camera2);
      }
    }
    // =====================================================================
    // ENLACE CON EL PASO A PASO (una sola columna de 8 etapas)
    // =====================================================================
    var line = 'estructural';
    var storageKey = 'tingalfa-sim-line';
    // Se recuerda si el visitante dejó cada línea reproduciendo o en pausa.
    var quiere = { estructural: !reduceMotion, roscada: !reduceMotion };

    function stepButtons() {
      return Array.prototype.slice.call(document.querySelectorAll('#recorrido .stage-btn'));
    }

    function syncUI() {
      if (line !== 'estructural' && line !== 'roscada') return;
      var btns = stepButtons();
      var activo = line === 'estructural' ? active1 : active2;
      var datos = line === 'estructural' ? STRUCTURES_STEPS[active1] : CENTRIFUGE_STEPS[active2];
      btns.forEach(function (b, i) {
        var on = i === activo;
        b.classList.toggle('is-active', on);
        if (on) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
      var idx = document.getElementById('sc-idx');
      if (idx) idx.textContent = ('0' + (activo + 1)).slice(-2);
      var label = document.getElementById('sc-line-label');
      if (label) label.textContent = line === 'estructural'
        ? 'Vista 3D · piezas y estructuras'
        : 'Vista 3D · bulonería centrifugada';
      var live = document.getElementById('sc-live');
      if (live) {
        live.textContent = 'Etapa ' + (activo + 1) + ' de 08 · ' +
          datos.title.replace(/^\d+\.\s*/, '') + ' · ' + datos.temp;
      }
    }

    // La lista lateral muestra la secuencia de la línea que se está viendo.
    // Los textos del HTML se guardan para volver a piezas y estructuras.
    var listaOriginal = null;
    function renderLista() {
      var btns = stepButtons();
      var lista = document.querySelector('#recorrido .steps-v2');
      if (!btns.length) return;
      if (!listaOriginal) {
        listaOriginal = btns.map(function (b) {
          return {
            num: b.querySelector('.num').textContent,
            t: b.querySelector('.t').textContent,
            d: b.querySelector('.d').textContent
          };
        });
      }
      btns.forEach(function (b, i) {
        var num = b.querySelector('.num'), t = b.querySelector('.t'), d = b.querySelector('.d');
        if (line === 'estructural') {
          num.textContent = listaOriginal[i].num;
          t.textContent = listaOriginal[i].t;
          d.textContent = listaOriginal[i].d;
        } else if (CENTRIFUGE_STEPS[i]) {
          num.textContent = ('0' + (i + 1)).slice(-2);
          t.textContent = CENTRIFUGE_STEPS[i].title.replace(/^\d+\.\s*/, '');
          d.textContent = CENTRIFUGE_STEPS[i].desc;
        }
      });
      if (lista) lista.setAttribute('data-line', line);
    }

    function showLine(mode) {
      quiere[line] = line === 'estructural' ? isPlaying1 : isPlaying2;
      line = mode === 'roscada' ? 'roscada' : 'estructural';
      panel.setAttribute('data-mode', line);
      document.querySelectorAll('#recorrido [data-mode]').forEach(function (b) {
        var on = b.getAttribute('data-mode') === line;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      // La línea que no se ve queda detenida: no avanza su reloj ni gasta GPU.
      if (line === 'estructural') { setPlaying2(false); setPlaying1(quiere.estructural); }
      else { setPlaying1(false); setPlaying2(quiere.roscada); }
      try { window.localStorage.setItem(storageKey, line); } catch (e) {}
      renderLista();
      // El lienzo que se muestra recién ahora tiene ancho: recalcular cámara.
      requestAnimationFrame(function () {
        if (line === 'estructural') fit1(); else fit2();
      });
      syncUI();
    }

    document.querySelectorAll('#recorrido [data-mode]').forEach(function (b) {
      b.addEventListener('click', function () { showLine(b.getAttribute('data-mode')); });
    });

    // Tocar una etapa de la lista mueve la pieza en el visor de la línea activa.
    stepButtons().forEach(function (b, i) {
      b.addEventListener('click', function () {
        if (line === 'estructural') applyStep1(i); else applyStep2(i);
      });
    });

    // Flechas del teclado cuando el foco está dentro del panel.
    panel.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var step = e.key === 'ArrowRight' ? 1 : -1;
      if (line === 'estructural') applyStep1(active1 + step); else applyStep2(active2 + step);
    });

    panel.setAttribute('data-webgl', 'on');

    var guardada = null;
    try { guardada = window.localStorage.getItem(storageKey); } catch (e) {}
    showLine(guardada === 'roscada' ? 'roscada' : 'estructural');

    animate();
  })();