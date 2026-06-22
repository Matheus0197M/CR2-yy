export function isWebGLRenderer(scene) {
  const renderer = scene?.game?.renderer ?? scene?.renderer;
  return Boolean(
    renderer &&
    typeof Phaser !== "undefined" &&
    renderer.type === Phaser.WEBGL &&
    renderer.gl
  );
}

export function getAdditiveBlendMode(scene) {
  return isWebGLRenderer(scene) ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL;
}

export function applySafeAdditiveBlend(scene, gameObject) {
  gameObject?.setBlendMode?.(getAdditiveBlendMode(scene));
  return gameObject;
}

export function visualAlpha(scene, alpha, fallbackMultiplier = 1.7, fallbackMax = 1) {
  if (isWebGLRenderer(scene)) return alpha;
  return Math.min(fallbackMax, alpha * fallbackMultiplier);
}
