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

// src/ts/adjusts.ts
var brightness = null;
var contrast = null;
var initedAdjusts = false;
function adjust(state, adjust, amount) {
  if (!initedAdjusts) {
    initAdjusts(state.Module);
  }
  const adjusts = { brightness, contrast };
  const adjustFunc = adjusts[adjust];
  if (adjustFunc) {
    adjustFunc(state.currentImagePtr, state.ctx.canvas.width, state.ctx.canvas.height, Number(amount));
    updateCanvas(state);
  }
}
function initAdjusts(Module) {
  brightness = Module.cwrap("brightness", null, [...Array(4).fill("number")]);
  contrast = Module.cwrap("contrast", null, [...Array(4).fill("number")]);
  initedAdjusts = true;
}
export {
  adjust
};

//# debugId=F7E0F23E91A8388364756E2164756E21
