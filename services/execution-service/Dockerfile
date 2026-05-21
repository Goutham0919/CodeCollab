FROM node:20-bookworm-slim

WORKDIR /app

# ── Language runtimes ────────────────────────────────────────────────────────
RUN apt-get update && apt-get install -y --no-install-recommends \
      gcc g++ \
      default-jdk \
      golang-go \
      ruby \
      php-cli \
      bash \
      curl ca-certificates unzip \
    && rm -rf /var/lib/apt/lists/*

# Rust — installed to a world-readable path so non-root user can invoke it
ENV RUSTUP_HOME=/usr/local/rustup \
    CARGO_HOME=/usr/local/cargo \
    PATH=/usr/local/cargo/bin:$PATH
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \
      | sh -s -- -y --default-toolchain stable --profile minimal --no-modify-path \
    && chmod -R a+rx /usr/local/rustup /usr/local/cargo

# .NET SDK 8
RUN curl -sSL https://dot.net/v1/dotnet-install.sh \
      | bash /dev/stdin --channel 8.0 --install-dir /usr/share/dotnet \
    && ln -sf /usr/share/dotnet/dotnet /usr/local/bin/dotnet
ENV DOTNET_ROOT=/usr/share/dotnet

# Kotlin (needs Java, installed above)
RUN curl -fsSL https://github.com/JetBrains/kotlin/releases/download/v2.0.0/kotlin-compiler-2.0.0.zip \
      -o /tmp/kotlin.zip \
    && unzip -q /tmp/kotlin.zip -d /opt \
    && rm /tmp/kotlin.zip
ENV PATH=/opt/kotlinc/bin:$PATH

# ── App ──────────────────────────────────────────────────────────────────────
RUN groupadd -r appgroup && useradd -r -g appgroup appuser

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
RUN chown -R appuser:appgroup /app

USER appuser

EXPOSE 3004
HEALTHCHECK --interval=30s --timeout=5s \
    CMD curl -f http://localhost:3004/health || exit 1

CMD ["node", "src/index.js"]
