import * as THREE from 'three';

function flatMat(color, roughness = 0.78) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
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

  // Torso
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

  // Flying Squirrel Glide Membranes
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

  // Head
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

  // Tufted Ears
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

  // 6-Segment Dynamic Fluffy Tail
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
    if (i === 0) {
      segPivot.position.set(0, 0.08, -0.34);
    } else {
      segPivot.position.set(0, 0, -segSpecs[i - 1].len);
    }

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
    tailSegments
  };
}
