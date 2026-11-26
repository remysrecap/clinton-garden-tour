function decodeApartment(buffer) {
    const headerLength = new DataView(buffer).getUint32(0, true);
    const model = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)));
    const deltas = new DataView(buffer, 4 + headerLength);
    let offset = 0;
    for (const part of model.parts) {
        const positions = new Float32Array(part[3]);
        const indices = new Array(part[4]);
        const bytes = new Uint8Array(positions.buffer);
        const lanes = new Uint8Array(buffer, 4 + headerLength + offset, bytes.length);
        for (let lane = 0; lane < 4; lane++) {
            for (let i = 0; i < positions.length; i++) {
                bytes[4*i+lane] = lanes[lane*positions.length+i];
            }
        }
        offset += bytes.length;
        let index = 0;
        for (let i = 0; i < indices.length; i++, offset += 4) {
            index += deltas.getInt32(offset, true);
            indices[i] = index;
        }
        part[3] = positions;
        part[4] = indices;
    }
    if (offset !== deltas.byteLength) throw new Error('Incomplete apartment geometry');
    return model;
}

function loadModelScript(source) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = source;
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
    });
}

async function loadApartmentViewer() {
    const version = document.currentScript.src.split('?')[1] || '';
    try {
        const response = await fetch('model-data.bin?' + version);
        if (!response.ok) throw new Error('Model download failed');
        const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
        window.apartment = decodeApartment(await new Response(stream).arrayBuffer());
    } catch {
        await loadModelScript('model.js?' + version);
    }
    await loadModelScript('viewer.js?' + version);
}
loadApartmentViewer();
