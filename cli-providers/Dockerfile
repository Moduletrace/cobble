FROM oven/bun:1.4.3-debian
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git libatomic1 && rm -rf /var/lib/apt/lists/*
RUN bun add --exact zod@4.1.12 @anthropic-ai/claude-code@2.1.346 @openai/codex@0.177.3
ENV PATH="/app/node_modules/.bin:/usr/local/bin:/usr/bin:/bin" HOME=/home/bun
RUN ln -s /usr/local/bin/bun /usr/local/bin/node && mkdir -p /run/cobble-cli && chown bun:bun /run/cobble-cli /home/bun
COPY packages/cli-provider-protocol ./packages/cli-provider-protocol
COPY cli-providers ./cli-providers
USER bun
RUN claude --version && codex --version
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s CMD bun -e 'if (!(await fetch("http://localhost/v1/health",{unix:"/run/cobble-cli/service.sock"})).ok) process.exit(1)'
CMD ["bun", "cli-providers/server.ts"]
