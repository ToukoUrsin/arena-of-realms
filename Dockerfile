FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl bubblewrap && rm -rf /var/lib/apt/lists/* \
 && curl -fsSL -o /usr/local/bin/gnokey https://github.com/gnolang/gno/releases/download/v1.8.1/gnokey_linux_amd64 \
 && echo "196938766ca6123404c415a40537cce455af0715c8b54f15445866ea95e035f6  /usr/local/bin/gnokey" | sha256sum -c - \
 && curl -fsSL -o /usr/local/bin/gno https://github.com/gnolang/gno/releases/download/v1.8.1/gno_linux_amd64 \
 && echo "8fd0cb38dee165891aceeb225c65d97d5ffdb4424109854472f07e45e4175d92  /usr/local/bin/gno" | sha256sum -c - \
 && chmod +x /usr/local/bin/gnokey /usr/local/bin/gno \
 && mkdir -p /opt/gnoroot && curl -fsSL https://github.com/gnolang/gno/archive/refs/tags/v1.8.1.tar.gz \
    | tar -xz -C /opt/gnoroot --strip-components=1 gno-1.8.1/go.mod gno-1.8.1/gnovm/stdlibs gno-1.8.1/gnovm/tests/stdlibs
WORKDIR /srv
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
ENV NODE_ENV=production PORT=8080 GNO=/usr/local/bin/gno GNOROOT=/opt/gnoroot DRYRUN=/srv/tools/dryrun
EXPOSE 8080
CMD ["node", "app/server.mjs"]
