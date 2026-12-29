# Every compared tool at its newest stable release, in one Linux image.
#
# Rules: use the project's own Linux build when it offers one. Build from the
# release source, with the project's default options, when it does not. Use
# Debian's package only when the project itself points Linux users there.
# Every download is checked against downloads.txt.
#
#   docker build -f rig/Dockerfile --build-context dits=docker-image://dits-bench-bin:<commit> benchmarks/comparative
FROM debian:trixie-slim AS downloads
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl bzip2 unzip xz-utils
WORKDIR /dl
COPY rig/downloads.txt .
# Files are kept by checksum between builds, so adding a tool fetches one file, not all of them.
RUN --mount=type=cache,target=/cache grep -v '^#' downloads.txt | while read -r sum name url; do \
      if [ ! -f "/cache/$sum" ]; then \
        curl -fsSL --retry 3 -o /cache/new "$url" && echo "$sum  /cache/new" | sha256sum -c - && mv /cache/new "/cache/$sum" || exit 1; \
      fi; \
      cp "/cache/$sum" "$name"; \
    done

# Same compiler image as Dits, because Git now contains Rust as well.
FROM rust:1.94-trixie AS compile
RUN apt-get update && apt-get install -y --no-install-recommends libapr1-dev libaprutil1-dev liblz4-dev libutf8proc-dev
WORKDIR /build

FROM compile AS git
COPY --from=downloads /dl/git.tar.xz .
RUN tar xf git.tar.xz --strip-components=1 \
 && make -j2 prefix=/usr/local CFLAGS="-O2" NO_TCLTK=1 NO_GETTEXT=1 NO_CURL=1 NO_EXPAT=1 NO_PYTHON=1 NO_PERL=1 INSTALL_SYMLINKS=1 DESTDIR=/out all install

FROM compile AS subversion
COPY --from=downloads /dl/subversion.tar.bz2 .
RUN tar xf subversion.tar.bz2 --strip-components=1 \
 && ./configure -q --prefix=/usr/local --without-serf --without-apxs --without-swig --disable-nls CFLAGS="-O2" \
 && make -s -j2 && make -s DESTDIR=/out install

FROM compile AS bup
RUN apt-get install -y --no-install-recommends python3-dev python3-pyxattr libacl1-dev acl attr rsync
COPY --from=downloads /dl/bup.tar.gz .
# The source has no version stamp outside a Git checkout, so give it the release tag.
RUN tar xf bup.tar.gz --strip-components=1 \
 && git init -q && git add -A && git -c user.name=build -c user.email=build@example.invalid commit -q -m 0.34.1 && git tag 0.34.1 \
 && ./configure && make -j2 && make install PREFIX=/usr/local DESTDIR=/out

# The packages are the ones for Debian in rsync's INSTALL.md, and what SquashFS needs for its
# default settings. wimlib does without mounting and NTFS disks, which this test does not use.
FROM compile AS archives
RUN apt-get install -y --no-install-recommends gawk acl libacl1-dev attr libattr1-dev libxxhash-dev libzstd-dev liblz4-dev libssl-dev libidn2-dev \
      liblzo2-dev liblzma-dev zlib1g-dev
COPY --from=downloads /dl/rsync.tar.gz /dl/wimlib.tar.gz /dl/squashfs.tar.gz ./
RUN for name in rsync wimlib squashfs; do mkdir $name && tar xf $name.tar.gz -C $name --strip-components=1 || exit 1; done
RUN cd rsync && ./configure && make -j2 && make install DESTDIR=/out
RUN cd wimlib && ./configure --without-fuse --without-ntfs-3g && make -j2 && make install DESTDIR=/out
RUN cd squashfs/squashfs-tools && make -j2 && make install INSTALL_PREFIX=/out/usr/local INSTALL_MANPAGES_DIR=

# As its README says, without options. That means GLib does the checksums. Debian builds it the
# same way, Fedora with OpenSSL. Its configure script leaves out what is not installed here, such
# as the network. Saving and restoring a local folder uses none of that.
FROM compile AS ostree
RUN apt-get install -y --no-install-recommends bison pkgconf libglib2.0-dev liblzma-dev zlib1g-dev libext2fs-dev \
      libgpgme-dev libarchive-dev libfuse3-dev
COPY --from=downloads /dl/ostree.tar.xz .
RUN tar xf ostree.tar.xz --strip-components=1 && ./configure && make -j2 && make install DESTDIR=/out \
 && rm -rf /out/usr/local/include /out/usr/local/share/gir-1.0 /out/usr/local/lib/*.la

FROM compile AS small
COPY --from=downloads /dl/zstd.tar.gz /dl/zpaqfranz.tar.gz ./
RUN mkdir zstd zpaq && tar xf zstd.tar.gz -C zstd --strip-components=1 && tar xf zpaqfranz.tar.gz -C zpaq --strip-components=1 \
 && make -s -j2 -C zstd/programs zstd && install -D zstd/programs/zstd /out/usr/local/bin/zstd \
 && g++ -O3 -pthread -Dunix -DHWSHA2 zpaq/zpaqfranz.cpp -o /out/usr/local/bin/zpaqfranz
COPY rig/*.c .
RUN for name in measure canary; do cc -O2 -Wall -Wextra -Werror -pthread -o "/out/usr/local/bin/$name" "$name.c" || exit 1; done

FROM debian:trixie-slim AS python
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv python3-dev gcc libc6-dev librsync-dev
COPY rig/python.txt /python.txt
RUN while read -r package; do name=${package%==*}; \
      python3 -m venv "/opt/$name" && "/opt/$name/bin/pip" install --no-cache-dir -q "$package" || exit 1; \
      "/opt/$name/bin/pip" freeze >"/opt/$name/installed.txt"; \
    done </python.txt

# Game of Trees offers no Linux build, only the source of the portable release.
# Its configure sets no optimisation at all when CFLAGS is empty (configure.ac, line 49),
# so it gets the same -O2 as Git and Subversion here.
# It has to be configured for the place it ends up in: the paths of its helpers are compiled in.
FROM debian:trixie-slim AS got
RUN apt-get update && apt-get install -y --no-install-recommends \
      build-essential pkg-config bison libncurses-dev libbsd-dev libmd-dev uuid-dev zlib1g-dev libevent-dev libtls-dev libssl-dev
WORKDIR /build
COPY --from=downloads /dl/got-portable.tar.gz .
RUN tar xf got-portable.tar.gz --strip-components=1 \
 && ./configure --prefix=/usr/local CFLAGS="-O2" \
 && make -s -j2 && make -s DESTDIR=/out install

# darcs.net: "install latest Darcs 2.18.6: with cabal: cabal install darcs". Its own Linux
# binaries are "not up to date", and Debian 13 has 2.18.4. The compiler and cabal are Debian's.
# The state of the package index is pinned, so every library keeps its version;
# cabal checks each of them against the checksums in that signed index.
FROM debian:trixie-slim AS darcs
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates ghc cabal-install build-essential pkg-config libgmp-dev libncurses-dev zlib1g-dev
ENV LANG=C.UTF-8 INDEX=2026-12-28T00:00:00Z
RUN cabal update "hackage.haskell.org,$INDEX"
WORKDIR /build
COPY --from=downloads /dl/darcs.tar.gz .
RUN tar xf darcs.tar.gz --strip-components=1 && rm darcs.tar.gz
RUN cabal build -j2 --index-state="$INDEX" --only-dependencies exe:darcs
RUN cabal install -j2 --index-state="$INDEX" --installdir=/out/usr/local/bin --install-method=copy exe:darcs \
 && mkdir -p /out/usr/local/share/darcs \
 && { ghc --version; cabal --version; ls "$(dirname "$(find / -type d -name package.db -path '*ghc-*' -not -path '/usr/*' -not -path '/proc/*' | head -1)")"; } >/out/usr/local/share/darcs/built-with.txt

FROM debian:trixie-slim AS hugescm
COPY --from=downloads /dl/hugescm.tar.gz /dl/
WORKDIR /out/usr/local/bin
RUN tar xzf /dl/hugescm.tar.gz --wildcards --transform 's,.*/,,' '*bin/zeta' && chmod 755 zeta && ls -la

# Libra's ready-made Linux program needs glibc 2.43, Debian 13 has 2.41, so it stops with "GLIBC_2.43 not found".
# This is the other way its README gives: "cargo build --release --locked", with the packages its installation guide
# names for Debian, and libclang-dev, which the guide forgets: without it the build stops with "Unable to find libclang".
# One of its parts asks for Rust 1.98 or newer, hence not the 1.94 that the other tools use.
# Cargo.lock, inside the checked archive, holds the checksum of every library that is fetched here.
FROM rust:1.101.0-trixie@sha256:5acc77a1b13f4770295cabb9bec92ad15fea1f773af2e468a26af954b2fb31be AS libra
RUN apt-get update && apt-get install -y --no-install-recommends libfontconfig1-dev libxkbcommon-dev libxkbcommon-x11-dev libclang-dev
WORKDIR /build
COPY --from=downloads /dl/libra.tar.gz .
# The first line makes this build the first to go if the computer runs out of memory, not somebody else's work.
RUN --mount=type=cache,id=dits-add-big-git-crates,target=/usr/local/cargo/registry \
    --mount=type=cache,id=dits-add-big-git-crates-git,target=/usr/local/cargo/git \
    --mount=type=cache,id=dits-add-big-git-target,target=/build/target \
    echo 1000 >/proc/self/oom_score_adj \
 && tar xf libra.tar.gz --strip-components=1 \
 && CARGO_BUILD_JOBS=4 cargo build --release --locked --bin libra \
 && install -D -s target/release/libra /out/usr/local/bin/libra \
 && ls -la /out/usr/local/bin

# FVS2 offers no binaries. This is the build from its README, with the Go release its go.mod asks for.
# The README also clones a sibling folder "core", but this release takes that module from go.mod, checked against go.sum.
# The program has no version command. Go writes the release tag into it, so the source gets that tag here.
FROM downloads AS fvs2
RUN apt-get install -y --no-install-recommends git
WORKDIR /build
RUN tar xzf /dl/go.tar.gz -C /usr/local && tar xzf /dl/fvs2.tar.gz --strip-components=1 \
 && git init -q && git add -A && git -c user.name=build -c user.email=build@example.invalid commit -q -m v0.11.0 && git tag v0.11.0 \
 && export PATH=/usr/local/go/bin:$PATH GOTOOLCHAIN=local \
 && CGO_ENABLED=0 go build -p 2 -o /out/usr/local/bin/fvs2 ./cmd/fvs2 \
 && go version -m /out/usr/local/bin/fvs2

# Its README names libacl (access lists), zlib (compression, off by default) and readline as optional.
# Readline only serves the dialog mode, which this test does not use.
FROM debian:trixie-slim AS archives2
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev make libacl1-dev zlib1g-dev
WORKDIR /build
COPY --from=downloads /dl/xorriso.tar.gz .
RUN mkdir xorriso && tar xf xorriso.tar.gz -C xorriso --strip-components=1
RUN cd xorriso && ./configure && make -j2 && make install DESTDIR=/out

FROM debian:trixie-slim AS layerfs
COPY --from=downloads /dl/layerfs.tar.gz /dl/layerfs.tar.gz
RUN mkdir -p /out/opt/layerfs /out/usr/local/bin \
 && tar xzf /dl/layerfs.tar.gz -C /out/opt/layerfs \
 && ln -s /opt/layerfs/bin/layerfs /out/usr/local/bin/layerfs

# The host mount command on Linux uses the sealed bundle from the same
# LayerFS release. Its launcher on its own can import, but cannot commit edits.
FROM debian:trixie-slim AS layerfs-host
ADD --checksum=sha256:07415d33c5a1f679ba09c353f103a35fb8f4205b04ffa52da80d7e99c8f12fa3 \
    https://github.com/Ephemeral-AI-Lab/layerfs/releases/download/v2.0.1/layerfs-v2.0.1-bundle-linux-x86_64.tar.gz /dl/layerfs-host.tar.gz
RUN mkdir -p /out/opt/layerfs \
 && tar xzf /dl/layerfs-host.tar.gz -C /out/opt/layerfs \
 && test -x /out/opt/layerfs/bundle/linux-x86_64/layerfs-daemon

FROM debian:trixie-slim AS binaries
RUN apt-get update && apt-get install -y --no-install-recommends bzip2 unzip xz-utils
COPY --from=downloads /dl /dl
WORKDIR /out/usr/local/bin
RUN bunzip2 -c /dl/restic.bz2 > restic \
 && tar xzf /dl/rustic.tar.gz rustic \
 && tar xzf /dl/kopia.tar.gz --strip-components=1 --wildcards '*/kopia' \
 && tar xzf /dl/desync.tar.gz desync \
 && tar xzf /dl/git-lfs.tar.gz --strip-components=1 --wildcards '*/git-lfs' \
 && tar xzf /dl/jj.tar.gz ./jj \
 && tar xzf /dl/oxen.tar.gz oxen \
 && tar xzf /dl/plakar.tar.gz plakar \
 && tar xzf /dl/lore.tar.gz ./lore \
 && tar xzf /dl/xdelta3.tar.gz --strip-components=1 --wildcards '*/xdelta3' \
 && tar xzf /dl/dits-release.tar.gz dits && mv dits dits-0.1.7 \
 && tar xzf /dl/fossil.tar.gz fossil \
 && tar xzf /dl/gat.tar.gz --strip-components=1 --wildcards '*/gat' \
 && tar xzf /dl/dvn.tar.gz --strip-components=1 --wildcards '*/dvn' \
 && tar xzf /dl/furl.tar.gz furl \
 && tar xzf /dl/kubo.tar.gz --strip-components=1 kubo/ipfs \
 && tar xzf /dl/kit.tar.gz kit \
 && cp /dl/duplicacy /dl/dar /dl/dar_manager /dl/v2 . \
 && tar xzf /dl/vykar.tar.gz --no-anchored vykar \
 && unzip -jq /dl/hdiffpatch.zip '*/hdiffz' '*/hpatchz' \
 && chmod 755 ./* \
 && mkdir -p /out/opt/borg /out/opt/sapling \
 && tar xzf /dl/borg.tgz -C /out/opt/borg --strip-components=1 \
 && tar xJf /dl/sapling.tar.xz -C /out/opt/sapling \
 && tar xzf /dl/git-annex.tar.gz -C /out/opt \
 && unzip -q /dl/duplicati.zip -d /out/opt && mv /out/opt/duplicati-* /out/opt/duplicati \
 && ls -la /out/opt/borg /out/opt/sapling /out/opt/git-annex.linux

FROM node:24-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates gpg gpg-agent libicu76 librsync2t64 libxxhash0 libzstd1 libssl3t64 libidn2-0 liblzo2-2 liblzma5 zlib1g \
      ffmpeg imagemagick libimage-exiftool-perl sqlite3 unzip fonts-dejavu-core \
      e2fsprogs util-linux mount python3 python3-pyxattr libpython3.13 libacl1 libapr1t64 libaprutil1t64 libutf8proc3 liblz4-1 \
      libfontconfig1 libxkbcommon0 libxkbcommon-x11-0 libtls28t64 libevent-core-2.1-7t64 libgmp10 libtinfo6 fuse3 \
      libglib2.0-0t64 libgpgme11t64 libarchive13t64 libselinux1 libmount1 \
 && rm -rf /var/lib/apt/lists/*
COPY --from=git /out /
COPY --from=subversion /out /
COPY --from=bup /out /
COPY --from=archives /out /
COPY --from=ostree /out /
COPY --from=got /out /
COPY --from=darcs /out /
COPY --from=hugescm /out /
COPY --from=libra /out /
COPY --from=fvs2 /out /
COPY --from=archives2 /out /
COPY --from=layerfs /out /
COPY --from=small /out /
COPY --from=python /opt /opt
COPY --from=binaries /out /
COPY --from=dits /dits /usr/local/bin/dits
RUN ln -s /opt/mercurial/bin/hg /opt/dvc/bin/dvc /opt/breezy/bin/brz /opt/duplicity/bin/duplicity /opt/rdiff-backup/bin/rdiff-backup \
      /opt/sapling/sl /opt/git-annex.linux/git-annex /opt/duplicati/duplicati-cli /usr/local/bin/ \
 && ln -s "$(ls /opt/borg/borg*.exe /opt/borg/borg 2>/dev/null | head -1)" /usr/local/bin/borg \
 && ldconfig
COPY --from=layerfs-host /out /
COPY . /rig
ENTRYPOINT ["/bin/bash", "/rig/rig/entry.sh"]
CMD ["node", "/rig/harness/main.mjs", "prove"]
