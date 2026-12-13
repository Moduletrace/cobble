# Real Node for the CLIs that need it (MiniMax Code wants 22.19 or newer); Bun runs the companion.
FROM node:24.24.0-trixie-slim AS node

# The Node CLIs install with npm, as their publishers document: MiniMax Code's
# install script needs better-sqlite3's binding built first, which npm's
# order guarantees and Bun's does not. Only the installed tree is copied on.
FROM node AS clis
RUN npm install --global --prefix /opt/clis --no-audit --no-fund \
    opencode-ai@1.19.6 @earendil-works/pi-coding-agent@1.10.0 @qwen-code/qwen-code@0.29.10 @minimax-ai/code@0.8.8 \
    @github/copilot@1.0.125

FROM oven/bun:1.4.3-debian
ARG TARGETARCH
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git libatomic1 && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/node /usr/local/bin/node
# Every CLI pinned: the companion drives only the versions in `testedVersions`.
RUN bun add --exact --trust zod@4.1.12 @anthropic-ai/claude-code@2.1.346 @openai/codex@0.177.3
COPY --from=clis /opt/clis /opt/clis
# Antigravity ships as a tarball per architecture, checked against its published digest.
RUN set -eu; \
    base=https://storage.googleapis.com/antigravity-public/antigravity-cli/1.5.30-6546581994995712; \
    case "${TARGETARCH:-amd64}" in \
      amd64) url=$base/linux-x64/cli_linux_x64.tar.gz; sum=de52a594377781005cf96e28736e15f9e198abec6c473a366ada3c96072798d37a6327c8af4e6297e9bada5f3a1419c686588d85d09ac59a38335525d99dc868 ;; \
      arm64) url=$base/linux-arm/cli_linux_arm64.tar.gz; sum=9d8cd240217558b6bfd78d1128f61972266e2da8461f1c0a099e211042847863c50bc9873232f3927b123901585faa8513375b614cd4318817452b41562f0e83 ;; \
      *) echo "No Antigravity build for $TARGETARCH" >&2; exit 1 ;; \
    esac; \
    curl -fsSL -o /tmp/agy.tgz "$url"; \
    echo "$sum  /tmp/agy.tgz" | sha512sum -c -; \
    mkdir -p /opt/antigravity; tar xzf /tmp/agy.tgz -C /opt/antigravity antigravity; rm /tmp/agy.tgz; \
    ln -s /opt/antigravity/antigravity /usr/local/bin/agy
ENV PATH="/app/node_modules/.bin:/opt/clis/bin:/usr/local/bin:/usr/bin:/bin" HOME=/home/bun
# Copilot unpacks itself (about 360 MB) on first run. Unpacked here once, read
# only: two first runs at once (a status check beside a sign-in) broke each other.
RUN COPILOT_CACHE_HOME=/opt/copilot-cache copilot --version
RUN mkdir -p /run/cobble-cli && chown bun:bun /run/cobble-cli /home/bun
COPY packages/cli-provider-protocol ./packages/cli-provider-protocol
COPY cli-providers ./cli-providers
USER bun
RUN claude --version && codex --version && opencode --version && pi --version && qwen --version && mcode --version && agy --version \
    && COPILOT_CACHE_HOME=/opt/copilot-cache copilot --version
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD bun -e 'if (!(await fetch("http://localhost/v1/health",{unix:"/run/cobble-cli/service.sock"})).ok) process.exit(1)'
CMD ["bun", "cli-providers/server.ts"]
