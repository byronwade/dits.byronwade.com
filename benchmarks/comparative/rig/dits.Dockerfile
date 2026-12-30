# Dits from the committed source, built the way the Linux release is built.
FROM rust:1.94-trixie AS build
ARG JOBS=3
WORKDIR /src
ADD dits-src.tar /src/
RUN cargo build --locked --release -p dits --bin dits -j ${JOBS} \
 && install -m 755 target/release/dits /usr/local/bin/dits \
 && dits --version
FROM scratch
COPY --from=build /usr/local/bin/dits /dits
