// Vite collects these decoder files with the app. The model never supplies a decoder URL.
import { LoadingManager } from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import dracoScript from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url'
import dracoWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url'
import basisScript from 'three/addons/libs/basis/basis_transcoder.js?url'
import basisWasm from 'three/addons/libs/basis/basis_transcoder.wasm?url'

function decoderManager(files) {
  return new LoadingManager().setURLModifier(url => {
    if (Object.hasOwn(files, url)) return files[url]
    if (/^(blob:|data:)/i.test(url)) return url
    throw new Error('压缩资源包含外部地址，已停止读取。')
  })
}

export function configure(loader, extensions) {
  const bindings = []
  if (extensions.includes('EXT_meshopt_compression')) loader.setMeshoptDecoder(MeshoptDecoder)
  if (extensions.includes('KHR_draco_mesh_compression')) {
    const decoder = new DRACOLoader(decoderManager({
      'draco_wasm_wrapper.js': dracoScript, 'draco_decoder.wasm': dracoWasm
    })).setWorkerLimit(2).setDecoderConfig({ type: 'wasm' })
    loader.setDRACOLoader(decoder)
    bindings.push(decoder)
  }
  if (extensions.includes('KHR_texture_basisu')) {
    const basis = new KTX2Loader(decoderManager({
      'basis_transcoder.js': basisScript, 'basis_transcoder.wasm': basisWasm
    })).setWorkerLimit(2)
    // Transcode to RGBA8 so previews, exports and the stage need no shared GL context.
    basis.detectSupport({ extensions: { has: () => false } })
    loader.setKTX2Loader(basis)
    bindings.push(basis)
  }
  return () => bindings.forEach(binding => binding.dispose())
}
