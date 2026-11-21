# syntax=docker/dockerfile:1
#
# Three stages, one image:
#   1. client: the bun build of the Phaser client into client/dist.
#   2. builder: the Rust server, built with BuildKit cache mounts so the
#      cargo registry, target/ and sccache survive between builds (same
#      approach as the twig image).
#   3. runtime: slim Debian with the server binary and the built client.
#
# The server serves the client bundle itself, so there is no separate web
# server. Config is by environment: PORT, BIND_ADDRESS, STATIC_DIR.

FROM oven/bun:1 AS client

WORKDIR /app/client

COPY client/package.json client/bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

COPY client ./
RUN bun run build

FROM rust:slim-bookworm AS builder

WORKDIR /app

# sccache caches rustc outputs across builds. Pinned, built without cloud
# backends: only the local disk cache is used.
RUN --mount=type=cache,target=/usr/local/cargo/registry,sharing=locked \
    cargo install sccache --version 0.18.0 --locked --no-default-features --root /usr/local

ENV CARGO_INCREMENTAL=0 \
    CARGO_NET_RETRY=10 \
    CARGO_TERM_COLOR=always \
    RUSTC_WRAPPER=sccache \
    SCCACHE_DIR=/sccache

COPY Cargo.toml Cargo.lock ./
COPY src ./src

# target/ lives in the cache mount, so the binary is copied out before the
# mount is released.
RUN --mount=type=cache,target=/usr/local/cargo/registry,sharing=locked \
    --mount=type=cache,target=/app/target,sharing=locked \
    --mount=type=cache,target=/sccache,sharing=locked \
    cargo build --release --locked \
    && cp target/release/gravy /usr/local/bin/gravy \
    && sccache --show-stats

FROM debian:bookworm-slim

# ino reads these: the image is pushed as silenloc/gravy and deployed to
# gravy.silenlocatelli.ch through the Ino server.
LABEL remote="silenloc/gravy" \
      ino.deploy.server="https://ino.silenlocatelli.ch" \
      ino.deploy.host="gravy.silenlocatelli.ch"

WORKDIR /app

COPY --from=builder /usr/local/bin/gravy /app/gravy
COPY --from=client /app/client/dist /app/static

ENV PORT=80 \
    BIND_ADDRESS=0.0.0.0 \
    STATIC_DIR=/app/static \
    RUST_LOG=info

EXPOSE 80

ENTRYPOINT ["./gravy"]
