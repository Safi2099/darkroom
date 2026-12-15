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

// src/ts/filters.ts
var greyscale = null;
var sepia = null;
var invert = null;
var blur = null;
var edges = null;
var sharpen = null;
var initedFilters = false;
function filter(state, filter) {
  if (!initedFilters) {
    initFilters(state.Module);
  }
  const filters = { greyscale, sepia, invert, blur, edges, sharpen };
  const filterFunc = filters[filter];
  if (!filterFunc) {
    return;
  }
  filterFunc(state.currentImagePtr, state.ctx.canvas.width, state.ctx.canvas.height);
  updateCanvas(state);
}
function initFilters(Module) {
  greyscale = Module.cwrap("greyscale", null, ["number", "number", "number"]);
  sepia = Module.cwrap("sepia", null, ["number", "number", "number"]);
  invert = Module.cwrap("invert", null, ["number", "number", "number"]);
  blur = Module.cwrap("blur", null, ["number", "number", "number"]);
  edges = Module.cwrap("edges", null, ["number", "number", "number"]);
  sharpen = Module.cwrap("sharpen", null, ["number", "number", "number"]);
  initedFilters = true;
}
export {
  filter
};

//# debugId=A15940004820A92664756E2164756E21
