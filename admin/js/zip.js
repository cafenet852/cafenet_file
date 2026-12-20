// ساخت فایل ZIP بدون فشرده‌سازی (store) در مرورگر، با پشتیبانی از نام‌های فارسی (UTF-8)

const CRC_TABLE = (() => {

  const table = new Uint32Array(256);

  for (let n = 0; n < 256; n++) {

    let c = n;

    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }

    table[n] = c >>> 0;

  }

  return table;

})();

// محاسبهٔ تدریجی CRC32؛ مقدار اولیه 0 است
export function crc32Update(previous, bytes) {

  let c = (previous ^ 0xffffffff) >>> 0;

  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }

  return (c ^ 0xffffffff) >>> 0;

}

export class ZipBuilder {

  constructor() {

    this.parts = [];
    this.entries = [];
    this.offset = 0;
    this.encoder = new TextEncoder();

    const now = new Date();

    this.dosTime =
      (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);

    this.dosDate =
      ((now.getFullYear() - 1980) << 9) |
      ((now.getMonth() + 1) << 5) |
      now.getDate();

  }

  // chunks: آرایه‌ای از Uint8Array؛ size و crc باید از قبل محاسبه شده باشند
  addFile(path, chunks, size, crc) {

    this.#add(path, chunks, size, crc, 0);

  }

  addFolder(path) {

    this.#add(path.endsWith("/") ? path : path + "/", [], 0, 0, 0x10);

  }

  #add(path, chunks, size, crc, attributes) {

    const name = this.encoder.encode(path);

    const header = new DataView(new ArrayBuffer(30));

    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 0x0800, true);
    header.setUint16(8, 0, true);
    header.setUint16(10, this.dosTime, true);
    header.setUint16(12, this.dosDate, true);
    header.setUint32(14, crc, true);
    header.setUint32(18, size, true);
    header.setUint32(22, size, true);
    header.setUint16(26, name.length, true);
    header.setUint16(28, 0, true);

    this.entries.push({ name, size, crc, attributes, offset: this.offset });

    this.parts.push(header.buffer, name, ...chunks);

    this.offset += 30 + name.length + size;

  }

  build() {

    const directoryStart = this.offset;

    let directorySize = 0;

    for (const entry of this.entries) {

      const record = new DataView(new ArrayBuffer(46));

      record.setUint32(0, 0x02014b50, true);
      record.setUint16(4, 20, true);
      record.setUint16(6, 20, true);
      record.setUint16(8, 0x0800, true);
      record.setUint16(10, 0, true);
      record.setUint16(12, this.dosTime, true);
      record.setUint16(14, this.dosDate, true);
      record.setUint32(16, entry.crc, true);
      record.setUint32(20, entry.size, true);
      record.setUint32(24, entry.size, true);
      record.setUint16(28, entry.name.length, true);
      record.setUint16(30, 0, true);
      record.setUint16(32, 0, true);
      record.setUint16(34, 0, true);
      record.setUint16(36, 0, true);
      record.setUint32(38, entry.attributes, true);
      record.setUint32(42, entry.offset, true);

      this.parts.push(record.buffer, entry.name);

      directorySize += 46 + entry.name.length;

    }

    const end = new DataView(new ArrayBuffer(22));

    end.setUint32(0, 0x06054b50, true);
    end.setUint16(4, 0, true);
    end.setUint16(6, 0, true);
    end.setUint16(8, this.entries.length, true);
    end.setUint16(10, this.entries.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, directoryStart, true);
    end.setUint16(20, 0, true);

    this.parts.push(end.buffer);

    return new Blob(this.parts, { type: "application/zip" });

  }

}
