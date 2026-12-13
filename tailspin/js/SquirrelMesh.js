import * as THREE from 'three';

function flatMat(color, roughness = 0.78, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true
  });
}

export function createSquirrelRig() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const trickPivot = new THREE.Group();
  root.add(bodyPivot);
  bodyPivot.add(trickPivot);

  const furMain = flatMat(0xd96428, 0.82);
  const furDark = flatMat(0xa84318, 0.85);
  const furCream = flatMat(0xfff1d6, 0.85);
  const noseMat = flatMat(0x2a1b16, 0.4);
  const eyeMat = flatMat(0x16161c, 0.15);
  const eyeShine = flatMat(0xffffff, 0.1);
  const wingMat = flatMat(0xe8945a, 0.8);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.36, 0);
  trickPivot.add(torsoGroup);

  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), furMain);
  torso.scale.set(0.88, 0.82, 1.48);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), furCream);
  belly.position.set(0, -0.09, 0.04);
  belly.scale.set(0.75, 0.65, 1.32);
  torsoGroup.add(belly);

  const glideFlapL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.035, 0.56), wingMat);
  glideFlapL.position.set(-0.24, -0.02, 0.0);
  glideFlapL.scale.set(0.01, 1, 0.8);
  glideFlapL.castShadow = true;
  torsoGroup.add(glideFlapL);

  const glideFlapR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.035, 0.56), wingMat);
  glideFlapR.position.set(0.24, -0.02, 0.0);
  glideFlapR.scale.set(0.01, 1, 0.8);
  glideFlapR.castShadow = true;
  torsoGroup.add(glideFlapR);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.16, 0.38);
  torsoGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 1), furMain);
  cranium.scale.set(0.95, 0.9, 1.08);
  cranium.castShadow = true;
  headGroup.add(cranium);

  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), furCream);
    cheek.position.set(s * 0.12, -0.05, 0.1);
    headGroup.add(cheek);
  }

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 6), furMain);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.03, 0.22);
  headGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.DodecahedronGeometry(0.042, 0), noseMat);
  nose.position.set(0, -0.02, 0.31);
  headGroup.add(nose);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.DodecahedronGeometry(0.048, 1), eyeMat);
    eye.position.set(s * 0.13, 0.05, 0.13);
    headGroup.add(eye);

    const gleam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), eyeShine);
    gleam.position.set(s * 0.15, 0.07, 0.16);
    headGroup.add(gleam);
  }

  const ears = [];
  for (const s of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.position.set(s * 0.12, 0.16, -0.02);
    earPivot.rotation.z = -s * 0.22;

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 5), furDark);
    ear.position.y = 0.09;
    ear.castShadow = true;
    earPivot.add(ear);

    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 4), furCream);
    tuft.position.y = 0.21;
    earPivot.add(tuft);

    headGroup.add(earPivot);
    ears.push(earPivot);
  }

  /* ---- Unlockable Procedural Cosmetics ---- */
  // 1. Tiny Red Bandana (5 Acorns) — headband + trailing knot behind head
  const bandanaGroup = new THREE.Group();
  const redCloth = flatMat(0xe63946, 0.65);
  const bandRing = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.042, 5, 12), redCloth);
  bandRing.rotation.x = Math.PI / 2;
  bandRing.position.set(0, 0.1, 0.01);
  bandanaGroup.add(bandRing);
  const knotCore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), redCloth);
  knotCore.position.set(0, 0.1, -0.2);
  bandanaGroup.add(knotCore);
  for (const s of [-1, 1]) {
    const tailRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.025, 0.24), redCloth);
    tailRibbon.position.set(s * 0.05, 0.08, -0.31);
    tailRibbon.rotation.set(-0.22, s * 0.28, 0);
    bandanaGroup.add(tailRibbon);
  }
  bandanaGroup.visible = false;
  headGroup.add(bandanaGroup);

  // 2. Aviator Goggles (10 Acorns) — glossy cyan lenses + leather strap
  const gogglesGroup = new THREE.Group();
  const strapMat = flatMat(0x4a2f1d, 0.85);
  const brassMat = flatMat(0xd4a345, 0.35, 0.65);
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x22e8ff,
    emissive: new THREE.Color(0x0088aa),
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.55,
    flatShading: true
  });
  const gStrap = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.026, 5, 12), strapMat);
  gStrap.rotation.x = Math.PI / 2;
  gStrap.position.set(0, 0.06, 0.0);
  gogglesGroup.add(gStrap);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 8), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(s * 0.095, 0.06, 0.175);
    gogglesGroup.add(rim);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.062, 8), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(s * 0.095, 0.06, 0.178);
    gogglesGroup.add(lens);
  }
  gogglesGroup.visible = false;
  headGroup.add(gogglesGroup);

  // 3. Barnaby's Golden Monocle & Top Hat (15 Acorns)
  const tophatGroup = new THREE.Group();
  const hatBlack = flatMat(0x1b1e26, 0.72);
  const goldMetal = flatMat(0xffd700, 0.22, 0.82);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.032, 10), hatBlack);
  brim.position.set(0, 0.2, 0.0);
  tophatGroup.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.14, 0.28, 10), hatBlack);
  crown.position.set(0, 0.35, 0.0);
  crown.castShadow = true;
  tophatGroup.add(crown);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.146, 0.055, 10), goldMetal);
  hatBand.position.set(0, 0.24, 0.0);
  tophatGroup.add(hatBand);
  const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 5, 12), goldMetal);
  monocle.position.set(0.13, 0.05, 0.19);
  tophatGroup.add(monocle);
  tophatGroup.visible = false;
  headGroup.add(tophatGroup);

  // 4. Duchess's Royal Tiara + Fluttering Purple Cape (25 Acorns)
  const royalHeadGroup = new THREE.Group();
  const tiaraBase = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.02, 5, 10), goldMetal);
  tiaraBase.rotation.x = Math.PI / 2;
  tiaraBase.position.set(0, 0.2, 0.03);
  royalHeadGroup.add(tiaraBase);
  for (let i = -1; i <= 1; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, i === 0 ? 0.14 : 0.095, 4), goldMetal);
    spike.position.set(i * 0.075, 0.25 + (i === 0 ? 0.02 : 0), 0.11 - Math.abs(i) * 0.03);
    royalHeadGroup.add(spike);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), flatMat(0xc77dff, 0.2, 0.4));
  gem.position.set(0, 0.24, 0.145);
  royalHeadGroup.add(gem);
  royalHeadGroup.visible = false;
  headGroup.add(royalHeadGroup);

  const capePivot = new THREE.Group();
  capePivot.position.set(0, 0.16, 0.18);
  const purpleVelvet = flatMat(0x7b2cbf, 0.72);
  const capeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.66), purpleVelvet);
  capeMesh.position.set(0, 0.02, -0.34);
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.048, 0.1), furCream);
  capeTrim.position.set(0, 0.02, -0.64);
  capePivot.add(capeTrim);
  capePivot.visible = false;
  torsoGroup.add(capePivot);

  // Articulated Limbs
  const makeLeg = (isBack, side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (isBack ? 0.2 : 0.17), -0.08, isBack ? -0.24 : 0.22);

    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(isBack ? 0.13 : 0.095, isBack ? 0.28 : 0.24, isBack ? 0.18 : 0.11),
      furDark
    );
    upper.position.y = -0.12;
    upper.castShadow = true;
    pivot.add(upper);

    const paw = new THREE.Mesh(
      new THREE.BoxGeometry(isBack ? 0.12 : 0.1, 0.07, isBack ? 0.22 : 0.14),
      furCream
    );
    paw.position.set(0, -0.24, 0.05);
    paw.castShadow = true;
    pivot.add(paw);

    torsoGroup.add(pivot);
    return pivot;
  };

  const legFL = makeLeg(false, -1);
  const legFR = makeLeg(false, 1);
  const legBL = makeLeg(true, -1);
  const legBR = makeLeg(true, 1);

  const segSpecs = [
    { r: 0.16, len: 0.20, mat: furDark  },
    { r: 0.22, len: 0.23, mat: furMain  },
    { r: 0.27, len: 0.25, mat: furMain  },
    { r: 0.29, len: 0.26, mat: furMain  },
    { r: 0.25, len: 0.24, mat: furCream },
    { r: 0.16, len: 0.19, mat: furCream }
  ];

  const tailSegments = [];
  let parent = torsoGroup;
  for (let i = 0; i < segSpecs.length; i++) {
    const spec = segSpecs[i];
    const segPivot = new THREE.Group();
    if (i === 0) segPivot.position.set(0, 0.08, -0.34);
    else segPivot.position.set(0, 0, -segSpecs[i - 1].len);

    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(spec.r, 1), spec.mat);
    puff.position.set(0, 0, -spec.len * 0.45);
    puff.scale.set(0.95, 1.05, 1.15);
    puff.castShadow = true;
    segPivot.add(puff);

    parent.add(segPivot);
    tailSegments.push({
      pivot: segPivot,
      rotX: 0,
      rotY: 0,
      basePitch: i < 2 ? 0.52 : (i < 4 ? 0.25 : -0.18)
    });
    parent = segPivot;
  }

  return {
    root,
    bodyPivot,
    trickPivot,
    torsoGroup,
    headGroup,
    ears,
    glideFlapL,
    glideFlapR,
    legFL,
    legFR,
    legBL,
    legBR,
    tailSegments,
    capePivot,
    cosmetics: {
      bandana: bandanaGroup,
      goggles: gogglesGroup,
      tophat: tophatGroup,
      royalHead: royalHeadGroup,
      royalCape: capePivot
    }
  };
}
