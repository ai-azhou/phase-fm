// Plain worker: the fallback ships its own WebAssembly and requires no server encoder.
// Each independently decodable GOP is sent to the muxer before the next one begins.
let encoder, settings
self.onmessage = async ({ data }) => {
  try {
    if (data.settings) {
      settings = data.settings
      self.postMessage(null)
      return
    }
    if (!encoder) {
      encoder = await self.HME.createH264MP4Encoder()
      Object.assign(encoder, settings)
      encoder.initialize()
    }
    encoder.addFrameRgba(data.pixels)
    if (!data.flush) {
      self.postMessage(null)
      return
    }
    encoder.finalize()
    const bytes = encoder.FS.readFile(encoder.outputFilename)
    encoder.FS.unlink(encoder.outputFilename)
    encoder.delete()
    encoder = null
    self.postMessage({ bytes }, [bytes.buffer])
  } catch (error) {
    self.postMessage({ error: String(error?.message || error) })
  }
}
