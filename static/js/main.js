// static/wasm/wasm.js
async function Module(moduleArg = {}) {
  var Module = moduleArg;
  var ENVIRONMENT_IS_WEB = !!globalThis.window;
  var ENVIRONMENT_IS_WORKER = !!globalThis.WorkerGlobalScope;
  var ENVIRONMENT_IS_NODE = globalThis.process?.versions?.node && globalThis.process?.type != "renderer";
  if (ENVIRONMENT_IS_NODE) {
    const { createRequire } = await import("node:module");
    var require2 = createRequire(import.meta.url);
  }
  var _scriptName = import.meta.url;
  var scriptDirectory = "";
  function locateFile(path) {
    if (Module["locateFile"])
      return Module["locateFile"](path, scriptDirectory);
    return scriptDirectory + path;
  }
  var readAsync, readBinary;
  if (ENVIRONMENT_IS_NODE) {
    var fs = require2("node:fs");
    if (_scriptName.startsWith("file:"))
      scriptDirectory = require2("node:path").dirname(require2("node:url").fileURLToPath(_scriptName)) + "/";
    readBinary = (filename) => {
      filename = isFileURI(filename) ? new URL(filename) : filename;
      var ret = fs.readFileSync(filename);
      return ret;
    };
    readAsync = async (filename, binary = true) => {
      filename = isFileURI(filename) ? new URL(filename) : filename;
      var ret = fs.readFileSync(filename, binary ? undefined : "utf8");
      return ret;
    };
    if (process.argv.length > 1)
      process.argv[1].replace(/\\/g, "/");
    process.argv.slice(2);
  } else if (ENVIRONMENT_IS_WEB || ENVIRONMENT_IS_WORKER) {
    try {
      scriptDirectory = new URL(".", _scriptName).href;
    } catch {}
    if (ENVIRONMENT_IS_WORKER)
      readBinary = (url) => {
        var xhr = new XMLHttpRequest;
        xhr.open("GET", url, false);
        xhr.responseType = "arraybuffer";
        xhr.send(null);
        return new Uint8Array(xhr.response);
      };
    readAsync = async (url) => {
      if (isFileURI(url))
        return new Promise((resolve, reject) => {
          var xhr = new XMLHttpRequest;
          xhr.open("GET", url, true);
          xhr.responseType = "arraybuffer";
          xhr.onload = () => {
            if (xhr.status == 200 || xhr.status == 0 && xhr.response) {
              resolve(xhr.response);
              return;
            }
            reject(xhr.status);
          };
          xhr.onerror = reject;
          xhr.send(null);
        });
      var response = await fetch(url, { credentials: "same-origin" });
      if (response.ok)
        return response.arrayBuffer();
      throw new Error(response.status + " : " + response.url);
    };
  }
  console.log.bind(console);
  var err = console.error.bind(console);
  var ABORT = false;
  var isFileURI = (filename) => filename.startsWith("file://");
  function updateMemoryViews() {
    var b = wasmMemory.buffer;
    HEAP8 = new Int8Array(b);
    Module["HEAPU8"] = HEAPU8 = new Uint8Array(b);
  }
  function preRun() {
    var preRun = Module["preRun"];
    if (preRun) {
      if (typeof preRun === "function")
        preRun = [preRun];
      onPreRuns.push(...preRun);
    }
    callRuntimeCallbacks(onPreRuns);
  }
  function initRuntime() {}
  function postRun() {
    var postRun = Module["postRun"];
    if (postRun) {
      if (typeof postRun === "function")
        postRun = [postRun];
      onPostRuns.push(...postRun);
    }
    callRuntimeCallbacks(onPostRuns);
  }
  function abort(what) {
    Module["onAbort"]?.(what);
    what = `Aborted(${what})`;
    err(what);
    ABORT = true;
    what += ". Build with -sASSERTIONS for more info.";
    throw new WebAssembly.RuntimeError(what);
  }
  var wasmBinaryFile;
  function findWasmBinary() {
    if (Module["locateFile"])
      return locateFile("wasm.wasm");
    return new URL("wasm.wasm", import.meta.url).href;
  }
  function getBinarySync(file) {
    if (readBinary)
      return readBinary(file);
    throw "both async and sync fetching of the wasm failed";
  }
  async function getWasmBinary(binaryFile) {
    if (true)
      try {
        return await readAsync(binaryFile);
      } catch {}
    return getBinarySync(binaryFile);
  }
  async function instantiateArrayBuffer(binaryFile, imports) {
    try {
      var binary = await getWasmBinary(binaryFile);
      var instance = await WebAssembly.instantiate(binary, imports);
      return instance;
    } catch (reason) {
      err(`failed to asynchronously prepare wasm: ${reason}`);
      abort(reason);
    }
  }
  async function instantiateAsync(binary, binaryFile, imports) {
    if (!binary && !isFileURI(binaryFile) && !ENVIRONMENT_IS_NODE)
      try {
        var response = fetch(binaryFile, { credentials: "same-origin" });
        var instantiationResult = await WebAssembly.instantiateStreaming(response, imports);
        return instantiationResult;
      } catch (reason) {
        err(`wasm streaming compile failed: ${reason}`);
        err("falling back to ArrayBuffer instantiation");
      }
    return instantiateArrayBuffer(binaryFile, imports);
  }
  function getWasmImports() {
    var imports = { a: wasmImports };
    return imports;
  }
  var callRuntimeCallbacks = (callbacks) => {
    while (callbacks.length > 0)
      callbacks.shift()(Module);
  };
  var onPostRuns = [];
  var onPreRuns = [];
  var stackRestore = (val) => __emscripten_stack_restore(val);
  var stackSave = () => _emscripten_stack_get_current();
  var HEAPU8;
  var abortOnCannotGrowMemory = () => {
    abort("OOM");
  };
  var UTF8Decoder = globalThis.TextDecoder && new TextDecoder;
  var findStringEnd = (heapOrArray, idx, maxBytesToRead, ignoreNul) => {
    var maxIdx = idx + maxBytesToRead;
    if (ignoreNul)
      return maxIdx;
    while (heapOrArray[idx] && !(idx >= maxIdx))
      ++idx;
    return idx;
  };
  var UTF8ArrayToString = (heapOrArray, idx = 0, maxBytesToRead, ignoreNul) => {
    var endPtr = findStringEnd(heapOrArray, idx, maxBytesToRead, ignoreNul);
    if (endPtr - idx > 16 && heapOrArray.buffer && UTF8Decoder)
      return UTF8Decoder.decode(heapOrArray.subarray(idx, endPtr));
    var str = "";
    while (idx < endPtr) {
      var u0 = heapOrArray[idx++];
      if (!(u0 & 128)) {
        str += String.fromCharCode(u0);
        continue;
      }
      var u1 = heapOrArray[idx++] & 63;
      if ((u0 & 224) == 192) {
        str += String.fromCharCode((u0 & 31) << 6 | u1);
        continue;
      }
      var u2 = heapOrArray[idx++] & 63;
      if ((u0 & 240) == 224)
        u0 = (u0 & 15) << 12 | u1 << 6 | u2;
      else
        u0 = (u0 & 7) << 18 | u1 << 12 | u2 << 6 | heapOrArray[idx++] & 63;
      if (u0 < 65536)
        str += String.fromCharCode(u0);
      else {
        var ch = u0 - 65536;
        str += String.fromCharCode(55296 | ch >> 10, 56320 | ch & 1023);
      }
    }
    return str;
  };
  var UTF8ToString_cache = {};
  var UTF8ToString = (ptr, maxBytesToRead, ignoreNul) => {
    var useCache = maxBytesToRead == null && ptr >= 0 && ptr < 0;
    if (useCache) {
      var rtn = UTF8ToString_cache[ptr];
      if (rtn != null)
        return rtn;
    }
    rtn = ptr ? UTF8ArrayToString(HEAPU8, ptr, maxBytesToRead, ignoreNul) : "";
    if (useCache)
      UTF8ToString_cache[ptr] = rtn;
    return rtn;
  };
  var getCFunc = (ident) => {
    var func = Module["_" + ident];
    return func;
  };
  var stackAlloc = (sz) => __emscripten_stack_alloc(sz);
  var lengthBytesUTF8 = (str) => {
    var len = 0;
    for (var i = 0;i < str.length; ++i) {
      var u = str.codePointAt(i);
      if (u <= 127)
        len++;
      else if (u <= 2047)
        len += 2;
      else if (u <= 65535)
        len += 3;
      else {
        len += 4;
        i++;
      }
    }
    return len;
  };
  var stringToUTF8Array = (str, heap, outIdx, maxBytesToWrite) => {
    if (!(maxBytesToWrite > 0))
      return 0;
    var startIdx = outIdx;
    var endIdx = outIdx + maxBytesToWrite - 1;
    for (var i = 0;i < str.length; ++i) {
      var u = str.codePointAt(i);
      if (u <= 127) {
        if (outIdx >= endIdx)
          break;
        heap[outIdx++] = u;
      } else if (u <= 2047) {
        if (outIdx + 1 >= endIdx)
          break;
        heap[outIdx++] = 192 | u >> 6;
        heap[outIdx++] = 128 | u & 63;
      } else if (u <= 65535) {
        if (outIdx + 2 >= endIdx)
          break;
        heap[outIdx++] = 224 | u >> 12;
        heap[outIdx++] = 128 | u >> 6 & 63;
        heap[outIdx++] = 128 | u & 63;
      } else {
        if (outIdx + 3 >= endIdx)
          break;
        heap[outIdx++] = 240 | u >> 18;
        heap[outIdx++] = 128 | u >> 12 & 63;
        heap[outIdx++] = 128 | u >> 6 & 63;
        heap[outIdx++] = 128 | u & 63;
        i++;
      }
    }
    heap[outIdx] = 0;
    return outIdx - startIdx;
  };
  var stringToUTF8 = (str, outPtr, maxBytesToWrite) => stringToUTF8Array(str, HEAPU8, outPtr, maxBytesToWrite);
  var stringToUTF8OnStack = (str) => {
    var size = lengthBytesUTF8(str) + 1;
    var ret = stackAlloc(size);
    stringToUTF8(str, ret, size);
    return ret;
  };
  var HEAP8;
  var writeArrayToMemory = (array, buffer) => {
    HEAP8.set(array, buffer);
  };
  var ccall = (ident, returnType, argTypes, args) => {
    var toC = { string: (str) => {
      var ret = 0;
      if (str !== null && str !== undefined && str !== 0)
        ret = stringToUTF8OnStack(str);
      return ret;
    }, array: (arr) => {
      var ret = stackAlloc(arr.length);
      writeArrayToMemory(arr, ret);
      return ret;
    } };
    function convertReturnValue(ret) {
      if (returnType === "string")
        return UTF8ToString(ret);
      if (returnType === "boolean")
        return Boolean(ret);
      return ret;
    }
    var func = getCFunc(ident);
    var cArgs = [];
    var stack = 0;
    if (args)
      for (var i = 0;i < args.length; i++) {
        var converter = toC[argTypes[i]];
        if (converter) {
          if (!stack)
            stack = stackSave();
          cArgs[i] = converter(args[i]);
        } else
          cArgs[i] = args[i];
      }
    var ret = func(...cArgs);
    ret = function(ret) {
      if (stack)
        stackRestore(stack);
      return convertReturnValue(ret);
    }(ret);
    return ret;
  };
  if (Module["noExitRuntime"])
    Module["noExitRuntime"];
  if (Module["print"])
    Module["print"];
  if (Module["printErr"])
    err = Module["printErr"];
  if (Module["arguments"])
    Module["arguments"];
  if (Module["thisProgram"])
    Module["thisProgram"];
  var preInit = Module["preInit"];
  if (preInit) {
    if (typeof preInit === "function")
      Module["preInit"] = preInit = [preInit];
    while (preInit.length > 0)
      preInit.shift()();
  }
  Module["ccall"] = ccall;
  Module["cwrap"] = (ident, returnType, argTypes, opts) => {
    var numericArgs = !argTypes || argTypes.every((type) => type === "number" || type === "boolean");
    var numericRet = returnType !== "string";
    if (numericRet && numericArgs && !opts)
      return getCFunc(ident);
    return (...args) => ccall(ident, returnType, argTypes, args);
  };
  var __emscripten_stack_restore, __emscripten_stack_alloc, _emscripten_stack_get_current, wasmMemory;
  function assignWasmExports(wasmExports) {
    Module["_brightness"] = wasmExports["c"];
    Module["_contrast"] = wasmExports["d"];
    Module["_greyscale"] = wasmExports["e"];
    Module["_sepia"] = wasmExports["f"];
    Module["_invert"] = wasmExports["g"];
    Module["_blur"] = wasmExports["h"];
    Module["_edges"] = wasmExports["i"];
    Module["_sharpen"] = wasmExports["j"];
    Module["_init_current"] = wasmExports["k"];
    Module["_free_prev"] = wasmExports["l"];
    Module["_flip_h"] = wasmExports["m"];
    Module["_flip_v"] = wasmExports["n"];
    Module["_resize"] = wasmExports["o"];
    Module["_crop"] = wasmExports["p"];
    __emscripten_stack_restore = wasmExports["q"];
    __emscripten_stack_alloc = wasmExports["r"];
    _emscripten_stack_get_current = wasmExports["s"];
    wasmMemory = wasmExports["b"];
    wasmExports["__indirect_function_table"];
  }
  var wasmImports = { a: (requestedSize) => {
    HEAPU8.length;
    requestedSize >>>= 0;
    abortOnCannotGrowMemory();
  } };
  var wasmExports;
  wasmExports = await async function() {
    function receiveInstance(instance) {
      wasmExports = instance.exports;
      assignWasmExports(wasmExports);
      updateMemoryViews();
      return wasmExports;
    }
    var info = getWasmImports();
    var instantiateWasm = Module["instantiateWasm"];
    if (instantiateWasm)
      return new Promise((resolve) => {
        instantiateWasm(info, (inst, mod) => {
          resolve(receiveInstance(inst));
        });
      });
    wasmBinaryFile ??= findWasmBinary();
    var result = await instantiateAsync(undefined, wasmBinaryFile, info);
    result.module;
    return receiveInstance(result.instance);
  }();
  await async function() {
    preRun();
    var setStatus = Module["setStatus"];
    if (setStatus) {
      setStatus("Running...");
      await new Promise((resolve) => setTimeout(resolve, 1));
      setTimeout(setStatus, 1, "");
    }
    if (ABORT)
      return;
    initRuntime();
    Module["onRuntimeInitialized"]?.();
    postRun();
  }();
  return Module;
}
var wasm_default = Module;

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
  const canvas2 = document.getElementById("canvas");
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
    canvas2.removeEventListener("mousedown", onMouseDown);
    canvas2.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  }
  canvas2.addEventListener("mousedown", onMouseDown);
  canvas2.addEventListener("mousemove", onMouseMove);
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

// src/ts/main.ts
async function main() {
  const Module = await wasm_default();
  const state = createState(Module);
  setupImageInput(state);
  setupOperations(state);
  setupExport(state);
}
function createState(Module) {
  const canvas2 = document.createElement("canvas");
  canvas2.id = "canvas";
  const ctx = canvas2.getContext("2d", { willReadFrequently: true });
  return {
    Module,
    canvas: canvas2,
    ctx,
    image: null,
    originalImageData: null,
    numBytes: null,
    currentImagePtr: null
  };
}
function setupImageInput(state) {
  const imageInput = document.getElementById("image-input");
  const canvasStack = document.querySelector(".canvas-stack");
  let currentObjectURL;
  imageInput.addEventListener("change", () => {
    const imageFile = imageInput.files[0];
    if (imageFile) {
      canvasStack.appendChild(state.canvas);
      state.image = new Image;
      if (currentObjectURL) {
        URL.revokeObjectURL(currentObjectURL);
      }
      state.image.src = URL.createObjectURL(imageFile);
      currentObjectURL = state.image.src;
      state.image.onload = () => {
        canvas.width = state.image.naturalWidth;
        canvas.height = state.image.naturalHeight;
        state.ctx.drawImage(state.image, 0, 0);
        syncImage(state);
      };
    }
  });
}
function setupOperations(state) {
  document.querySelectorAll(".operation-btn").forEach((button) => {
    button.addEventListener("click", () => {
      if (!imageOK(state.image)) {
        return;
      }
      const type = button.dataset.type;
      if (type === "filter") {
        filter(state, button.dataset.name);
      } else if (type === "adjust") {
        adjust(state, button.dataset.name, button.dataset.amount);
      } else if (type === "transform") {
        transform(state, button.dataset.name);
      } else if (type === "reset") {
        reset(state);
      }
    });
  });
}
function setupExport(state) {
  const exportButton = document.getElementById("export-button");
  const exportDropdown = document.getElementById("export-dropdown");
  exportButton.addEventListener("click", () => {
    if (!imageOK(state.image, state.originalImageData)) {
      return;
    } else if (!exportDropdown.value) {
      return;
    }
    canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      triggerDownload(url);
    }, exportDropdown.value);
  });
}
main().catch(console.error);

//# debugId=BC565FABF1F2A8D864756E2164756E21
