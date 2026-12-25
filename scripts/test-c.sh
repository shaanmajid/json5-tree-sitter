#!/usr/bin/env bash
# Link a consumer using only each installation's pkg-config metadata.
set -euo pipefail

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

test_install() {
    local prefix=$1 libdir
    local -a flags
    cmp LICENSE "$prefix/share/licenses/json5-tree-sitter/LICENSE"
    export PKG_CONFIG_LIBDIR="$prefix/lib/pkgconfig:$prefix/lib64/pkgconfig"
    libdir=$(pkg-config --variable=libdir json5-tree-sitter)
    read -ra flags <<< "$(pkg-config --cflags --libs json5-tree-sitter)"
    cc -std=c11 -x c - -o "$work/consumer" "${flags[@]}" <<'EOF'
#include <tree_sitter/json5-tree-sitter.h>
int main(void) { return tree_sitter_json5() == 0; }
EOF
    LD_LIBRARY_PATH="$libdir" "$work/consumer"
}

cmake -S . -B "$work/build" -DCMAKE_INSTALL_PREFIX="$work/cmake" -DTREE_SITTER_CLI=OFF
cmake --build "$work/build" --target install
test_install "$work/cmake"

# Make builds in place. Copy only the source inputs to protect local artifacts.
mkdir "$work/src" "$work/bindings"
cp -R Makefile LICENSE grammar.js grammar queries "$work/"
cp -R bindings/c "$work/bindings/"
cp -R src/grammar.json src/parser.c src/tree_sitter "$work/src/"
make -C "$work" PREFIX="$work/make" install
test_install "$work/make"
make -C "$work" PREFIX="$work/make" uninstall
