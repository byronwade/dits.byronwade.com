"""Build one deterministic CLI archive and checksum from a staged binary."""
import argparse
import gzip
import hashlib
import io
from pathlib import Path
import tarfile
import zipfile

PLATFORMS = ("darwin-arm64", "darwin-x64", "linux-x64", "linux-arm64",
             "linux-x64-musl", "linux-arm64-musl", "win32-x64", "win32-arm64")


def package(root: Path, platform: str) -> Path:
    if platform not in PLATFORMS:
        raise ValueError("unexpected release platform")
    windows = platform.startswith("win32-")
    member = "dits.exe" if windows else "dits"
    binary = root / platform / member
    if binary.is_symlink() or not binary.is_file() or not binary.stat().st_size:
        raise ValueError("expected a nonempty native executable")
    data = binary.read_bytes()
    archive = root / (f"dits-{platform}" + (".zip" if windows else ".tar.gz"))
    checksum = root / (archive.name + ".sha256")
    if checksum.exists():
        raise FileExistsError(checksum)

    # Exclude source paths, timestamps, ownership and host permissions.
    with archive.open("xb") as stream:
        if windows:
            info = zipfile.ZipInfo(member, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100755 << 16
            with zipfile.ZipFile(stream, "w") as writer:
                writer.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        else:
            info = tarfile.TarInfo(member)
            info.mode, info.size, info.mtime = 0o755, len(data), 0
            with gzip.GzipFile(filename="", mode="wb", fileobj=stream, mtime=0, compresslevel=9) as gz:
                with tarfile.open(fileobj=gz, mode="w", format=tarfile.USTAR_FORMAT) as writer:
                    writer.addfile(info, io.BytesIO(data))

    if windows:
        with zipfile.ZipFile(archive) as reader:
            valid = reader.namelist() == [member] and reader.read(member) == data
    else:
        with tarfile.open(archive, "r:gz") as reader:
            valid = (reader.getnames() == [member] and reader.getmember(member).mode == 0o755
                     and reader.extractfile(member).read() == data)
    if not valid:
        raise ValueError("release archive differs from staged executable")
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    with checksum.open("xb") as output:
        output.write(f"{digest}  {archive.name}\n".encode("ascii"))
    return archive


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("platform", choices=PLATFORMS)
    print(package(Path("artifacts"), parser.parse_args().platform))
