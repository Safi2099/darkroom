EMCC = emcc
WASM_SRC_DIR = src/wasm
WASM_OUT_DIR = static/wasm

TARGET_JS = $(WASM_OUT_DIR)/wasm.js
SRCS = $(wildcard $(WASM_SRC_DIR)/*.c)

# For emcc, so that it finds tsc
export PATH := $(CURDIR)/node_modules/.bin:$(PATH)

OPT_FLAGS = -O3
EXPORT_FLAGS = -s EXPORTED_RUNTIME_METHODS=ccall,cwrap,HEAPU8 \
			   -s EXPORT_ES6=1 \
			   -s INITIAL_MEMORY=134217728 \
			   --emit-tsd wasm.d.ts

all: $(TARGET_JS)

$(TARGET_JS): $(SRCS)
	$(EMCC) $(SRCS) \
		-o $(TARGET_JS) \
		$(EXPORT_FLAGS) \
		$(OPT_FLAGS)

clean:
	rm -f $(WASM_OUT_DIR)/*

.PHONY: all clean
