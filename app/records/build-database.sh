#!/bin/sh
# The standalone Workshop embeds this file. No network fetch at runtime.
set -eu
cd "$(dirname "$0")"
export CARGO_ENCODED_RUSTFLAGS="--remap-path-prefix=$(cd ../.. && pwd -P)=.$(printf '\037')--remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=cargo"
cargo build --release --locked --target wasm32-unknown-unknown --target-dir target
cp target/wasm32-unknown-unknown/release/bengkel_records.wasm database.wasm
chmod 644 database.wasm
