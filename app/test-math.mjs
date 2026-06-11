import * as THREE from 'three';

const group = {
  position: [10, 0, 0],
  rotation: [0, Math.PI / 2, 0],
  scale: [1, 1, 1],
  children: [
    {
      position: [5, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1]
    }
  ]
};

const groupObj = new THREE.Group();
groupObj.position.set(...group.position);
groupObj.rotation.set(...group.rotation);
groupObj.scale.set(...group.scale);
groupObj.updateMatrixWorld(true);

const child = group.children[0];
const childObj = new THREE.Object3D();
childObj.position.set(...child.position);
childObj.rotation.set(...child.rotation);
childObj.scale.set(...child.scale);

groupObj.add(childObj);
groupObj.updateMatrixWorld(true);

const worldPos = new THREE.Vector3();
const worldQuat = new THREE.Quaternion();
const worldScale = new THREE.Vector3();

childObj.getWorldPosition(worldPos);
childObj.getWorldQuaternion(worldQuat);
childObj.getWorldScale(worldScale);

const euler = new THREE.Euler().setFromQuaternion(worldQuat);

console.log('World Pos:', worldPos.toArray());
console.log('World Rot:', euler.toArray().slice(0, 3));
console.log('World Scale:', worldScale.toArray());
