# Builds the page and its server, and leaves only those two.
FROM debian:trixie-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl clang lld git libc6-dev perl && rm -rf /var/lib/apt/lists/*
# The install script, and the archive that it downloads, must match these checksums.
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) sum=22bc7b4896607dfc0d69dab91db54416b94367b81646e77d12054f682866ec9a ;; \
      arm64) sum=d91624e00ac7560d213b17b6e0e44bd147710971a15a4fbd6985bf6efb506d7e ;; \
    esac; \
    curl -fsSL -o /tmp/install.sh https://github.com/anomalyco/blood/raw/v0.0.23/tools/install/install.sh; \
    echo "efcfc001edd1fe2ca77705a0efbed7b780ce7efc7516ed6d64ec13699e1c6fc3  /tmp/install.sh" | sha256sum -c -; \
    sh /tmp/install.sh --version 0.0.23; \
    test "$(cat /root/.blood/toolchains/v0.0.23/.archive-sha256)" = "$sum"
ENV PATH="/root/.blood/bin:$PATH"
WORKDIR /src
COPY . .
RUN blood pkg fetch && ./build.sh && blood build server.main --release -o /server

FROM debian:trixie-slim
RUN useradd --system app && mkdir /data
WORKDIR /app
# For sending large pictures on, from the address from before.
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /server ./
COPY --from=build /src/site ./site
EXPOSE 8080
# A new disk belongs to root. The server gets its folder, and then runs without any rights beyond that. Its stack has
# room for a whole drawing.
CMD ["sh", "-c", "chown app /data && ulimit -s 65520 && exec setpriv --reuid=app --regid=app --clear-groups --bounding-set=-all --no-new-privs ./server 0.0.0.0 8080 /data"]
