# Builds the page and its server, and leaves only those two.
FROM debian:trixie-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang lld git libc6-dev perl && rm -rf /var/lib/apt/lists/*
# The install script, and the archive that it downloads, must match these checksums.
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) sum=1ed9c1a22f26a5de04901a0cd2ac4e5dc86fc74dc1151231d30cc01f88a1b9c8 ;; \
      arm64) sum=248d179c4d42c238a05ab8508b5de2c9ee32782290532274e8056393e46d1e90 ;; \
    esac; \
    curl -fsSL -o /tmp/install.sh https://github.com/anomalyco/blood/raw/v0.0.19/tools/install/install.sh; \
    echo "2e2c0e901fda87443130bc45e69678974c581a466e645b441b3dc0d0dfe44ab8  /tmp/install.sh" | sha256sum -c -; \
    sh /tmp/install.sh --version 0.0.19; \
    test "$(cat /root/.blood/toolchains/v0.0.19/.archive-sha256)" = "$sum"
ENV PATH="/root/.blood/bin:$PATH"
WORKDIR /src
COPY . .
RUN blood pkg fetch && ./build.sh && blood build server.main --release -o /server

FROM debian:trixie-slim
RUN useradd --system app && mkdir /data
WORKDIR /app
COPY --from=build /server ./
COPY --from=build /src/site ./site
EXPOSE 8080
# A new disk belongs to root. The server gets its folder, and then runs without any rights beyond that. Its stack has
# room for a whole drawing.
CMD ["sh", "-c", "chown app /data && ulimit -s 65520 && exec setpriv --reuid=app --regid=app --clear-groups --bounding-set=-all --no-new-privs ./server 0.0.0.0 8080 /data"]
