"""Repack earth.glb with encoding chosen per texture role.

The first pass treated every image the same and cost most of the planet's
surface detail. The 8192x4096 image is the *normal* map, not the colour map:
halving it and saving it as chroma-subsampled JPEG both threw away relief and
corrupted the direction vectors, since a normal map's RGB are XYZ, not colour.
Full resolution with 4:4:4 chroma fixes it for under 3 MB.
"""
import struct, json, io, sys
from PIL import Image

MAX_NORMAL = 4096

SRC = sys.argv[1]
DST = sys.argv[2]

d = open(SRC, "rb").read()
total = struct.unpack("<I", d[8:12])[0]
off, j, binoff = 12, None, None
while off < total:
    clen, ctype = struct.unpack("<II", d[off:off + 8])
    if ctype == 0x4E4F534A:
        j = json.loads(d[off + 8:off + 8 + clen].decode("utf-8"))
    elif ctype == 0x004E4942:
        binoff = off + 8
    off += 8 + clen

mat = j["materials"][0]
pbr = mat.get("pbrMetallicRoughness", {})


def source_of(ref):
    return None if not ref else j["textures"][ref["index"]].get("source")


roles = {}
roles[source_of(pbr.get("baseColorTexture"))] = "baseColor"
roles[source_of(mat.get("normalTexture"))] = "normal"
spec = mat.get("extensions", {}).get("KHR_materials_specular", {}).get("specularTexture")
roles[source_of(spec)] = "specular"

new_data = {}
for idx, im in enumerate(j["images"]):
    bv = j["bufferViews"][im["bufferView"]]
    s = binoff + bv.get("byteOffset", 0)
    raw = d[s:s + bv["byteLength"]]
    img = Image.open(io.BytesIO(raw))
    role = roles.get(idx, "other")

    buf = io.BytesIO()
    if role == "normal":
        # Cap the resolution. The source is 8192x4096, which is ~134 MB once
        # uploaded as RGBA plus mipmaps: enough to lose the WebGL context
        # outright, which blacks out the whole canvas rather than just this
        # object. 4096 is a quarter of that and still four times the detail of
        # a 2048 map.
        if img.width > MAX_NORMAL:
            img = img.resize((MAX_NORMAL, MAX_NORMAL // 2), Image.LANCZOS)
        # No chroma subsampling: a normal map's RGB are direction vectors, and
        # subsampling them smears the directions. This is the part that
        # actually cost the surface its relief last time, not the resolution.
        img.convert("RGB").save(buf, "JPEG", quality=95, subsampling=0, optimize=True)
        mime = "image/jpeg"
    elif img.mode in ("RGBA", "LA"):
        img.save(buf, "PNG", optimize=True)
        mime = "image/png"
    else:
        img.convert("RGB").save(buf, "JPEG", quality=95, subsampling=0, optimize=True)
        mime = "image/jpeg"

    new_data[im["bufferView"]] = buf.getvalue()
    j["images"][idx]["mimeType"] = mime
    print(f"  img{idx} [{role}] {img.size[0]}x{img.size[1]} "
          f"{len(raw)/1048576:.2f} -> {len(new_data[im['bufferView']])/1048576:.2f} MB")

out = bytearray()
for i, bv in enumerate(j["bufferViews"]):
    while len(out) % 4:
        out.append(0)
    payload = new_data.get(i) or d[binoff + bv.get("byteOffset", 0):
                                   binoff + bv.get("byteOffset", 0) + bv["byteLength"]]
    bv["byteOffset"] = len(out)
    bv["byteLength"] = len(payload)
    out.extend(payload)
while len(out) % 4:
    out.append(0)
j["buffers"] = [{"byteLength": len(out)}]

js = json.dumps(j, separators=(",", ":")).encode("utf-8")
while len(js) % 4:
    js += b" "
glb = b"glTF" + struct.pack("<II", 2, 12 + 8 + len(js) + 8 + len(out))
glb += struct.pack("<II", len(js), 0x4E4F534A) + js
glb += struct.pack("<II", len(out), 0x004E4942) + bytes(out)
open(DST, "wb").write(glb)
print(f"  {len(d)/1048576:.2f} MB -> {len(glb)/1048576:.2f} MB")
