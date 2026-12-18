// Small stand-ins for JavaScript features that PDF.js uses but older systems don't have yet
// (for example Safari 16 on macOS 13, or the web view on an older Linux).
// Everything else PDF.js needs comes with its "legacy" build.

if (typeof Promise.withResolvers !== "function") {
  Promise.withResolvers = function withResolvers() {
    let resolve, reject;
    const promise = new this((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  };
}

// Used by PDF.js when it reads fonts. Without it, Safari 16 draws pages without any text.
if (typeof ArrayBuffer.prototype.transferToFixedLength !== "function") {
  ArrayBuffer.prototype.transferToFixedLength = function transferToFixedLength(length = this.byteLength) {
    const copy = new ArrayBuffer(length);
    new Uint8Array(copy).set(new Uint8Array(this, 0, Math.min(length, this.byteLength)));
    return copy;
  };
}
if (typeof ArrayBuffer.prototype.transfer !== "function") {
  ArrayBuffer.prototype.transfer = ArrayBuffer.prototype.transferToFixedLength;
}
