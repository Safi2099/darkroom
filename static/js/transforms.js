// src/ts/helpers.ts
var initCurrent = null;
var freePrev = null;
var initedCHelpers = false;
function initCHelpers(state) {
  initCurrent = state.Module.cwrap("init_current", "number", ["number"]);
  freePrev = state.Module.cwrap("free_prev", null, ["number"]);
  initedCHelpers = true;
}
function syncImage(state) {
  if (!state.Module || !imageOK(state.image)) {
    return;
  }
  if (!initedCHelpers) {
    initCHelpers(state);
  }
  state.originalImageData = state.ctx.getImageData(0, 0, state.ctx.canvas.width, state.ctx.canvas.height);
  state.numBytes = state.originalImageData.data.length;
  if (state.currentImagePtr) {
    freePrev(state.currentImagePtr);
  }
  state.currentImagePtr = initCurrent(state.numBytes);
  state.Module.HEAPU8.set(state.originalImageData.data, state.currentImagePtr);
}
function updateCanvas(state) {
  const newData = new Uint8ClampedArray(state.Module.HEAPU8.buffer, state.currentImagePtr, state.numBytes);
  const newImageData = new ImageData(newData, state.ctx.canvas.width, state.ctx.canvas.height);
  state.ctx.putImageData(newImageData, 0, 0);
}
function reset(state) {
  if (!state.originalImageData || !state.currentImagePtr || !state.Module) {
    return;
  }
  state.ctx.canvas.width = state.originalImageData.width;
  state.ctx.canvas.height = state.originalImageData.height;
  state.numBytes = state.originalImageData.data.length;
  freePrev(state.currentImagePtr);
  state.currentImagePtr = initCurrent(state.numBytes);
  state.Module.HEAPU8.set(state.originalImageData.data, state.currentImagePtr);
  state.ctx.putImageData(state.originalImageData, 0, 0);
}
function imageOK(image) {
  return image && image.complete && image.naturalWidth;
}
function triggerDownload(blobURL) {
  const link = document.createElement("a");
  link.download = "image";
  link.href = blobURL;
  link.click();
  URL.revokeObjectURL(blobURL);
}

// src/ts/transform_ui.ts
var cropModeActive = false;
function callTransformWithReAlloc(state, transformFunc, nWidth, nHeight, args) {
  const tmp = transformFunc(state.currentImagePtr, state.ctx.canvas.width, state.ctx.canvas.height, nWidth, nHeight, ...args);
  if (!tmp)
    return;
  state.numBytes = nWidth * nHeight * 4;
  state.ctx.canvas.width = nWidth;
  state.ctx.canvas.height = nHeight;
  state.currentImagePtr = tmp;
  updateCanvas(state);
}
function runResizeDialog(state, resize) {
  const ratio = state.ctx.canvas.width / state.ctx.canvas.height;
  if (!Number.isFinite(ratio)) {
    return;
  }
  const inputDialog = document.getElementById("resize-dialog");
  const widthInput = document.getElementById("resize-width-input");
  const heightText = document.getElementById("resize-height-text");
  let width;
  let height;
  inputDialog.showModal();
  widthInput.addEventListener("input", showHeight);
  inputDialog.addEventListener("close", onClose, { once: true });
  function showHeight(event) {
    heightText.textContent = Math.round(Number(event.target.value) / ratio);
  }
  function onClose() {
    widthInput.removeEventListener("input", showHeight);
    width = Number(widthInput.value);
    height = Number(heightText.textContent);
    widthInput.value = "";
    heightText.textContent = "";
    if (width > 0 && width <= 3840 && height > 0 && height <= 2160) {
      callTransformWithReAlloc(state, resize, width, height, []);
    }
  }
}
function runCropMode(state, crop) {
  if (cropModeActive)
    return;
  cropModeActive = true;
  const dialog = document.getElementById("crop-dialog");
  const canvas = document.getElementById("canvas");
  const canvasStack = document.querySelector(".canvas-stack");
  const overlay = document.createElement("canvas");
  overlay.id = "overlay";
  canvasStack.appendChild(overlay);
  const overlayCtx = overlay.getContext("2d");
  overlay.width = state.ctx.canvas.width;
  overlay.height = state.ctx.canvas.height;
  overlayCtx.strokeStyle = "red";
  overlayCtx.lineWidth = 2;
  let mousePressed = false;
  let startX;
  let startY;
  let currentX;
  let currentY;
  let cropRect;
  document.body.style.cursor = "crosshair";
  function onMouseDown(event) {
    startX = event.offsetX;
    startY = event.offsetY;
    mousePressed = true;
  }
  function onMouseMove(event) {
    if (!mousePressed) {
      return;
    }
    currentX = event.offsetX;
    currentY = event.offsetY;
    const x = Math.min(startX, currentX);
    const y = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);
    cropRect = { x, y, width, height };
    overlayCtx.clearRect(0, 0, overlay.width, overlay.height);
    overlayCtx.strokeRect(x, y, width, height);
  }
  function onMouseUp() {
    if (!cropRect) {
      return;
    }
    mousePressed = false;
    dialog.showModal();
    dialog.addEventListener("close", dialogFunc, { once: true });
  }
  function dialogFunc() {
    if (dialog.returnValue === "apply" && cropRect) {
      callTransformWithReAlloc(state, crop, cropRect.width, cropRect.height, [cropRect.x, cropRect.y]);
    }
    cropModeActive = false;
    document.body.style.cursor = "default";
    overlay.remove();
    canvas.removeEventListener("mousedown", onMouseDown);
    canvas.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  }
  canvas.addEventListener("mousedown", onMouseDown);
  canvas.addEventListener("mousemove", onMouseMove);
  document.addEventListener("mouseup", onMouseUp);
}

// src/ts/transforms.ts
var fliph = null;
var flipv = null;
var resize = null;
var crop = null;
var initedTransforms = false;
function transform(state, transform) {
  if (!initedTransforms) {
    initTransforms(state.Module);
  }
  const transforms = { fliph, flipv, resize, crop };
  const transformFunc = transforms[transform];
  switch (transformFunc) {
    case resize:
      runResizeDialog(state, transformFunc);
      break;
    case crop:
      runCropMode(state, transformFunc);
      break;
    case fliph:
    case flipv:
      transformFunc(state.currentImagePtr, state.ctx.canvas.width, state.ctx.canvas.height);
      updateCanvas(state);
      break;
  }
}
function initTransforms(Module) {
  fliph = Module.cwrap("flip_h", null, [...Array(3).fill("number")]);
  flipv = Module.cwrap("flip_v", null, [...Array(3).fill("number")]);
  resize = Module.cwrap("resize", "number", [...Array(5).fill("number")]);
  crop = Module.cwrap("crop", "number", [...Array(7).fill("number")]);
  initedTransforms = true;
}
export {
  transform
};

//# debugId=9F1DAD86DE7D5D5164756E2164756E21
