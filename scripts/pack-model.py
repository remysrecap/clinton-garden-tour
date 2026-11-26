"""Pack the tour's exported model without changing any position or face index."""
from array import array
import gzip
import json
from pathlib import Path
import struct
import sys

site = Path(__file__).resolve().parents[1]
source = (site / 'model.js').read_bytes()
model = json.loads(source.split(b'=', 1)[1].strip().removesuffix(b';'))
metadata = []
geometry = bytearray()

def little_endian(values):
    assert values.itemsize == 4
    if sys.byteorder != 'little':
        values.byteswap()
    return values.tobytes()

for color, variant, wall, positions, indices, *material in model['parts']:
    metadata.append([color, variant, wall, len(positions), len(indices), *material])
    # Three.js uploads these positions as Float32. Byte lanes compress better
    # together and preserve every original GPU bit, including signed zero.
    floats = little_endian(array('f',positions))
    for lane in range(4):
        geometry.extend(floats[lane::4])
    previous = 0
    deltas = array('i')
    for index in indices:
        deltas.append(index-previous)
        previous=index
    geometry.extend(little_endian(deltas))
header = json.dumps({'parts':metadata,'walls':model['walls']}, separators=(',',':')).encode()
header += b' ' * (-len(header) % 4)
binary = struct.pack('<I',len(header)) + header + geometry
target = site / 'model-data.bin'
temporary = target.with_suffix('.tmp')
temporary.write_bytes(gzip.compress(binary,compresslevel=6,mtime=0))
temporary.replace(target)
print(f'{len(source):,} source bytes, {target.stat().st_size:,} packed bytes')
