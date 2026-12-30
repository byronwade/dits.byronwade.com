# Where the test files come from

The tests use real films, photos, sounds, games, code and data with open
licences. Nothing here is generated noise, because random or patterned test
data makes some tools look better or worse than they are.

[`sources.txt`](sources.txt) lists the address, size and SHA-256 checksum of
every original. `fetch.mjs` downloads them and refuses a file that differs by
a single byte. `build.mjs` then makes the before and after versions described
in [`scenarios.mjs`](scenarios.mjs), always inside the same Linux image.

We do not pass any of these files on. They are not stored in this repository.

| Material | Used for | Credit | Licence |
| --- | --- | --- | --- |
| Tears of Steel, 720p | Film tests, growth, file size series, safety test | (CC) Blender Foundation, [mango.blender.org](https://mango.blender.org) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Sintel trailer, 1080p | Master | (CC) Blender Foundation, [durian.blender.org](https://durian.blender.org) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Sintel soundtrack | Recording, growth | Jan Morgenstern, (CC) Blender Foundation, [durian.blender.org](https://durian.blender.org) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Sprite Fright, shot 030_0020, animations A and B | 3D scenes | [Blender Studio](https://studio.blender.org/films/sprite-fright/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 26 photos of the Earth, taken from the International Space Station | Photo library, poster, growth, safety test | [NASA](https://images.nasa.gov) | Not copyrighted in the United States |
| Mindustry v159.7 and v160 | Game project, file number series | [Anuken and contributors](https://github.com/Anuken/Mindustry) | [GPL-3.0](https://github.com/Anuken/Mindustry/blob/master/LICENSE) |
| curl, the ten releases from 8.8.0 to 8.13.0 | Code project, growth, file number series, safety test | [Daniel Stenberg and contributors](https://curl.se) | [curl licence](https://curl.se/docs/copyright.html) |
| Lists of towns and villages, from geonamescache 3.0.2 | Database, table | [GeoNames](https://www.geonames.org), packed by [geonamescache](https://github.com/yaph/geonamescache) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), geonamescache itself MIT |
| Pythia 14M, steps 142,000 and 143,000 | AI checkpoints | [EleutherAI](https://huggingface.co/EleutherAI/pythia-14m) | [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) |

## What we changed

- **Tears of Steel** is cut to two minutes, its sound is compressed anew and it
  gets a new title. For three of the tests the picture is compressed anew too:
  twice with a caption burnt in, once in another quality. The film in the growth
  series is exported again once. For the file size series we cut pieces out of the
  file as they come, so they do not play, and overwrite or insert a few bytes.
- **The Sintel trailer** is cut to seven seconds, recoloured in one second and
  converted to ProRes.
- **The Sintel soundtrack** is cut, converted to an uncompressed recording with
  16 bits and 48 kHz, and pieces are inserted and cut out.
- **Sprite Fright** is used as it is, and a second time in a compressed form that
  our own code writes the way Blender 5.0 does. Blender Studio published the two
  files as variants of one shot, not as two saves in a row.
- **The photos** are copied. In the edited version two get a rating, one is
  cropped, two are renamed, one is deleted and three are added. The first one,
  resized and painted over, is the background of the poster. The poster is
  written with ImageMagick in Photoshop's format, not with Photoshop.
- **Mindustry and curl** are unpacked without the files that tell version control
  what to skip (such as `.gitignore`) and without the folder `.github`, so that
  every tool sees the same files. In the file number series and in the safety test
  a line of text is added to some files.
- **The GeoNames lists** become a database and a table. In the edited version we
  made 300 population numbers wrong on purpose, by adding 17, and added 500 places
  that we had left out of the first version. Do not use these files as a source.
- **Pythia** is used as it is.
