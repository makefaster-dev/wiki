const fs = require('fs')
const path = require('path')
const mime = require('mime-types')

/**
 * Serve build-time precompressed siblings (.br / .gz) of static assets.
 * Rewrites the request to the compressed file when the client accepts the
 * encoding and a sibling exists, so the static handler downstream serves
 * bytes compressed at max quality instead of re-compressing per request.
 */
module.exports = (rootPath) => {
  const siblingCache = new Map()

  const hasSibling = (relPath, ext) => {
    const key = relPath + ext
    if (!siblingCache.has(key)) {
      siblingCache.set(key, fs.existsSync(path.join(rootPath, relPath + ext)))
    }
    return siblingCache.get(key)
  }

  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { return next() }
    const relPath = decodeURIComponent(req.path).replace(/^\//, '')
    if (relPath.includes('..')) { return next() }
    const contentType = mime.lookup(relPath)
    if (!contentType) { return next() }
    const acceptEncoding = req.headers['accept-encoding'] || ''
    let encodingExt = null
    let encoding = null
    if (/\bbr\b/.test(acceptEncoding) && hasSibling(relPath, '.br')) {
      encodingExt = '.br'
      encoding = 'br'
    } else if (/\bgzip\b/.test(acceptEncoding) && hasSibling(relPath, '.gz')) {
      encodingExt = '.gz'
      encoding = 'gzip'
    }
    if (!encoding) { return next() }
    req.url = req.url.replace(req.path, req.path + encodingExt)
    res.set('Content-Encoding', encoding)
    res.set('Content-Type', contentType)
    res.set('Vary', 'Accept-Encoding')
    next()
  }
}
