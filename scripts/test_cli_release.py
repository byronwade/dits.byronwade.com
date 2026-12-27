"""Local release archive checks. No signing, submission, or upload."""
import hashlib
import os
from pathlib import Path
import tarfile
import tempfile
import unittest
import zipfile

from build_windows_release import check_paths
from package_cli_release import package


class ReleaseTests(unittest.TestCase):
    def test_same_bytes_ignore_input_path_and_time(self):
        with tempfile.TemporaryDirectory() as temp:
            for platform in ("win32-x64", "darwin-arm64", "linux-x64-musl"):
                with self.subTest(platform=platform):
                    results = []
                    for epoch in (946684800, 1704067200):
                        root = Path(temp, str(epoch))
                        windows = platform.startswith("win32-")
                        name = "dits.exe" if windows else "dits"
                        binary = root / platform / name
                        binary.parent.mkdir(parents=True)
                        data = bytes(range(256)) * 16
                        binary.write_bytes(data)
                        os.utime(binary, (epoch, epoch))
                        path = package(root, platform)
                        self.assertEqual(path.name, f"dits-{platform}" + (".zip" if windows else ".tar.gz"))
                        results.append(path.read_bytes())
                        digest = hashlib.sha256(results[-1]).hexdigest()
                        self.assertEqual((root / (path.name + ".sha256")).read_bytes(),
                                         f"{digest}  {path.name}\n".encode("ascii"))
                        if windows:
                            with zipfile.ZipFile(path) as archive:
                                self.assertEqual(archive.namelist(), [name])
                                self.assertEqual(archive.read(name), data)
                        else:
                            with tarfile.open(path, "r:gz") as archive:
                                self.assertEqual(archive.getnames(), [name])
                                self.assertEqual(archive.getmember(name).mode, 0o755)
                                self.assertEqual(archive.extractfile(name).read(), data)
                        with self.assertRaises(FileExistsError):
                            package(root, platform)
                        self.assertEqual(path.read_bytes(), results[-1])
                    self.assertEqual(*results)

    def test_private_build_paths_block_distribution(self):
        roots = [r"C:\Users\test operator", r"D:\work\dits"]
        check_paths(b"no local path in this file", roots)
        for raw in (roots[0], roots[0].replace("\\", "/"), roots[1].upper(),
                    roots[1].replace("\\", "\\\\")):
            for encoding in ("utf-8", "utf-16le"):
                with self.assertRaisesRegex(ValueError, "build path"):
                    check_paths(b"binary" + raw.encode(encoding) + b"more", roots)

    def test_refuse_unrecognized_target_and_empty_input(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            with self.assertRaises(ValueError):
                package(root, "../outside")
            (root / "win32-arm64").mkdir()
            (root / "win32-arm64/dits.exe").touch()
            with self.assertRaises(ValueError):
                package(root, "win32-arm64")
            self.assertEqual(len(list(root.iterdir())), 1)


if __name__ == "__main__":
    unittest.main()
