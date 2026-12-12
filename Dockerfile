# The native forecast (tools/native): Gno's math libraries, pd and the 15 programs of 1980 compiled as
# Go once, with the Go compiler and linker kept, so each forecast compiles only the program (in /opt/native).
FROM node:22-slim AS native
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL -o /tmp/go.tgz https://go.dev/dl/go1.24.4.linux-amd64.tar.gz \
 && echo "77e5da33bb72aeaef1ba4418b6fe511bc4d041873cbf82e5aa6318740df98717  /tmp/go.tgz" | sha256sum -c - \
 && mkdir -p /usr/local/go && tar -xzf /tmp/go.tgz -C /usr/local/go --strip-components=1 && rm /tmp/go.tgz \
 && mkdir -p /opt/gnoroot && curl -fsSL https://github.com/gnolang/gno/archive/refs/tags/v1.8.1.tar.gz \
    | tar -xz -C /opt/gnoroot --strip-components=1 gno-1.8.1/gnovm/stdlibs/math
WORKDIR /srv
COPY gno/p ./gno/p
COPY tools/native ./tools/native
RUN GO=/usr/local/go/bin/go GNOROOT=/opt/gnoroot node tools/native/native.mjs prepare /opt/native && rm -rf /opt/native/src /opt/native/sample

FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl bubblewrap fonts-dejavu-core && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL -o /tmp/resvg.tgz https://github.com/linebender/resvg/releases/download/v0.51.0/resvg-linux-x86_64.tar.gz \
 && echo "e2a3e1fd663fe4d1bb9569b8080dd86115194a47cdf3462c98bdcb2f1c453bb8  /tmp/resvg.tgz" | sha256sum -c - \
 && tar -xzf /tmp/resvg.tgz -C /usr/local/bin resvg && rm /tmp/resvg.tgz \
 && curl -fsSL -o /usr/local/bin/gnokey https://github.com/gnolang/gno/releases/download/v1.8.1/gnokey_linux_amd64 \
 && echo "196938766ca6123404c415a40537cce455af0715c8b54f15445866ea95e035f6  /usr/local/bin/gnokey" | sha256sum -c - \
 && curl -fsSL -o /usr/local/bin/gno https://github.com/gnolang/gno/releases/download/v1.8.1/gno_linux_amd64 \
 && echo "8fd0cb38dee165891aceeb225c65d97d5ffdb4424109854472f07e45e4175d92  /usr/local/bin/gno" | sha256sum -c - \
 && chmod +x /usr/local/bin/gnokey /usr/local/bin/gno \
 && mkdir -p /opt/gnoroot && curl -fsSL https://github.com/gnolang/gno/archive/refs/tags/v1.8.1.tar.gz \
    | tar -xz -C /opt/gnoroot --strip-components=1 gno-1.8.1/go.mod gno-1.8.1/gnovm/stdlibs gno-1.8.1/gnovm/tests/stdlibs
WORKDIR /srv
COPY --from=native /opt/native /opt/native
COPY gno ./gno
COPY tools ./tools
COPY app ./app
COPY ref/sample30.json ./ref/sample30.json
COPY ref/ecology_parity.json ./ref/ecology_parity.json
COPY ref/noisy/v1-entries.json ./ref/noisy/v1-entries.json
COPY ref/noisy_parity.json ref/noisy_eco_parity.json ./ref/
COPY ref/eco-state ./ref/eco-state
COPY ref/builder-tests.json ./ref/builder-tests.json
COPY numbers.json ./numbers.json
ENV NODE_ENV=production PORT=8080 GNO=/usr/local/bin/gno GNOROOT=/opt/gnoroot DRYRUN=/srv/tools/dryrun ECODRY_NATIVE=/opt/native RESVG=/usr/local/bin/resvg
EXPOSE 8080
CMD ["sh", "app/start.sh"]
