import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { CROUCH_HEIGHT } from "../config";
import type { Fighter } from "./Fighter";

// Temporary block body. In Phase 7 only this file changes to use GLB models.
export class FighterBody {
  private root: TransformNode;

  constructor(
    private fighter: Fighter,
    private scene: Scene,
    private shadows: ShadowGenerator,
  ) {
    const { name, height, width, bodyColor, trimColor } = fighter.stats;
    this.root = new TransformNode(name, scene);

    const body = this.makeMaterial("body", bodyColor);
    const trim = this.makeMaterial("trim", trimColor);
    const skin = this.makeMaterial("skin", "#b87a4b");

    // Built looking right (+X). Sizes are parts of the total height and width.
    // addBlock(material, [length, height, depth], [x, y, z])
    const h = height;
    const w = width;
    this.addBlock(trim, [w * 0.35, h * 0.34, 0.24], [0, h * 0.17, -0.2]); // legs
    this.addBlock(trim, [w * 0.35, h * 0.34, 0.24], [0, h * 0.17, 0.2]);
    this.addBlock(body, [w * 0.6, h * 0.36, 0.72], [0, h * 0.5, 0]); // chest
    this.addBlock(skin, [w * 0.62, h * 0.3, 0.56], [0.03, h * 0.84, 0]); // big head
    this.addBlock(trim, [w * 0.12, h * 0.06, 0.4], [w * 0.36, h * 0.87, 0]); // face marker
    this.addBlock(skin, [w * 0.3, h * 0.12, 0.2], [w * 0.35, h * 0.58, -0.42]); // fists
    this.addBlock(skin, [w * 0.3, h * 0.12, 0.2], [w * 0.35, h * 0.58, 0.42]);
  }

  // blend: how far we are between the last two logic updates (0 to 1).
  draw(blend: number, frameSeconds: number): void {
    const f = this.fighter;
    this.root.position.x = f.previousX + (f.x - f.previousX) * blend;
    this.root.position.y = f.previousY + (f.y - f.previousY) * blend;

    // Ease towards the target pose so turning and crouching don't snap.
    const ease = 1 - Math.exp(-20 * frameSeconds);
    const turn = f.facing === 1 ? 0 : Math.PI;
    const squash = f.crouching ? CROUCH_HEIGHT : 1;
    const lean = f.dashing ? -0.2 : 0;
    this.root.rotation.y += (turn - this.root.rotation.y) * ease;
    this.root.rotation.z += (lean - this.root.rotation.z) * ease;
    this.root.scaling.y += (squash - this.root.scaling.y) * ease;
  }

  private addBlock(
    material: StandardMaterial,
    [length, height, depth]: [number, number, number],
    [x, y, z]: [number, number, number],
  ): void {
    const block = CreateBox("block", { width: length, height, depth }, this.scene);
    block.position.set(x, y, z);
    block.material = material;
    block.parent = this.root;
    this.shadows.addShadowCaster(block);
  }

  private makeMaterial(name: string, color: string): StandardMaterial {
    const material = new StandardMaterial(name, this.scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.specularColor = Color3.Black(); // matte, no plastic shine
    return material;
  }
}
