/**
 * Precompress static client assets with Brotli (max quality) and Gzip so the
 * server can serve compressed siblings instead of re-compressing on the fly.
 * Runs as the last step of `yarn build`.
 */
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const ASSETS_DIR = path.join(process.cwd(), 'assets')
const COMPRESSIBLE = new Set(['.js', '.css', '.svg', '.json', '.xml', '.txt', '.map', '.webmanifest'])
const MIN_SIZE = 1024

function * walk (dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      yield * walk(full)
    } else if (entry.isFile()) {
      yield full
    }
  }
}

let count = 0
let savedBytes = 0
for (const file of walk(ASSETS_DIR)) {
  const ext = path.extname(file)
  if (!COMPRESSIBLE.has(ext)) continue
  const source = fs.readFileSync(file)
  if (source.length < MIN_SIZE) continue
  const br = zlib.brotliCompressSync(source, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: zlib.constants.BROTLI_MAX_QUALITY,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: source.length
    }
  })
  const gz = zlib.gzipSync(source, { level: zlib.constants.Z_BEST_COMPRESSION })
  if (br.length < source.length) {
    fs.writeFileSync(`${file}.br`, br)
    savedBytes += source.length - br.length
    count++
  }
  if (gz.length < source.length) {
    fs.writeFileSync(`${file}.gz`, gz)
  }
}

console.info(`Precompressed ${count} assets (${Math.round(savedBytes / 1024)} KB saved with Brotli)`)
