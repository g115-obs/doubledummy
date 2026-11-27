#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
source_dir="${1:?Podaj katalog pobranego DDS v2.9.0}"
test "$(git -C "$source_dir" rev-parse HEAD)" = 8d75755c8df81999557758c9757514edb94017bc
mkdir -p engine
build_dir="$(mktemp -d)"
trap 'rm -f "$build_dir/System.cpp"; rmdir "$build_dir"' EXIT
patch -s -o "$build_dir/System.cpp" "$source_dir/src/System.cpp" dds-wasm-memory.patch
inputs=()
for source in "$source_dir"/src/*.cpp; do
  if [[ "${source##*/}" != System.cpp ]]; then inputs+=("$source"); fi
done
em++ -O3 --no-entry -std=c++11 -include cstdio -I"$source_dir/include" -I"$source_dir/src" \
  "${inputs[@]}" "$build_dir/System.cpp" dds-adapter.cpp \
  -sMODULARIZE=1 -sEXPORT_NAME=createDDS -sENVIRONMENT=worker,node \
  -sEXPORTED_FUNCTIONS=_evaluate,_malloc,_free -sEXPORTED_RUNTIME_METHODS=ccall,getValue,setValue \
  -sINITIAL_MEMORY=33554432 -sMAXIMUM_MEMORY=134217728 -sSTACK_SIZE=4194304 \
  -sALLOW_MEMORY_GROWTH=1 -o engine/dds.js
cp "$source_dir/LICENSE" engine/LICENSE
