// One square pool frame shared between the renderer and the HTTP handler.
// Keep rows in PNG scanline order so encoding needs no second full buffer.
#pragma once
#include <atomic>
#include <cstdint>
#include <cstring>
#include <initializer_list>

namespace esphome { namespace tidepool {
class PoolSnapshot {
#ifndef POOL_PANEL_SIDE
#define POOL_PANEL_SIDE 32
#endif
  static constexpr int W = POOL_PANEL_SIDE, H = W, STRIDE = W * 3 + 1, SNAPSHOT_RAW = H * STRIDE;
  static constexpr int OFFSET = 48;  // signature, IHDR, IDAT header, zlib and stored block headers
  uint8_t bytes_[SNAPSHOT_RAW + 68]{};
  std::atomic<unsigned> busy_{0};  // RP2040 provides 32-bit atomic exchange.
  bool ready_ = false;

  void encode(uint8_t *out) {
    static_assert(W < 256 && H < 256 && SNAPSHOT_RAW < 65536);
    auto writeBigEndian32 = [&](uint32_t n) { for (int i = 24; i >= 0; i -= 8) *out++ = n >> i; };
    auto checksum = [&](const uint8_t *start) {
      uint32_t crc = 0xffffffff;
      while (start < out) {
        crc ^= *start++;
        for (int i = 0; i < 8; i++) crc = (crc >> 1) ^ ((crc & 1) ? 0xedb88320u : 0);
      }
      writeBigEndian32(~crc);
    };
    writeBigEndian32(0x89504e47); writeBigEndian32(0x0d0a1a0a);
    writeBigEndian32(13); uint8_t *start = out;
    writeBigEndian32(0x49484452); writeBigEndian32(W); writeBigEndian32(H); writeBigEndian32(0x08020000); *out++ = 0; checksum(start);
    writeBigEndian32(SNAPSHOT_RAW + 11); start = out;
    writeBigEndian32(0x49444154); *out++ = 0x78; *out++ = 1; *out++ = 1;
    for (int n : {SNAPSHOT_RAW, 65535-SNAPSHOT_RAW}) { *out++ = n & 255; *out++ = n >> 8; }
    const uint8_t *raw = out;
    out += SNAPSHOT_RAW;
    uint32_t a = 1, b = 0;
    while (raw < out) { a = (a + *raw++) % 65521; b = (b+a) % 65521; }
    writeBigEndian32((b << 16) | a); checksum(start);
    writeBigEndian32(0); writeBigEndian32(0x49454e44); writeBigEndian32(0xae426082);
  }

 public:
  static constexpr unsigned SIZE = SNAPSHOT_RAW + 68;
  // Never stall the panel for an HTTP reader. A null image means the LEDs are off.
  void capture(const uint8_t *rgb, int cols, int rows) {
    if (busy_.exchange(1, std::memory_order_acquire)) return;
    ready_ = cols == W && rows == H;
    if (ready_) for (int y = 0; y < H; ++y) {
      uint8_t *row = bytes_ + OFFSET + y * STRIDE;
      *row++ = 0;
      if (rgb) memcpy(row, rgb + y * W * 3, W * 3);
      else memset(row, 0, W * 3);
    }
    busy_.store(0, std::memory_order_release);
  }

  template<class Consume> bool pixels(Consume consume) {
    if (busy_.exchange(1, std::memory_order_acquire)) return false;
    const bool ok=ready_;
    if (ok) consume(bytes_+OFFSET+1,STRIDE);
    busy_.store(0,std::memory_order_release);
    return ok;
  }

  // The consumer must copy the bytes before returning.
  template<class Write> bool read(Write write) {
    if (busy_.exchange(1, std::memory_order_acquire)) return false;
    const bool ok = ready_;
    if (ok) { encode(bytes_); write(bytes_, SIZE); }
    busy_.store(0, std::memory_order_release);
    return ok;
  }
};
inline PoolSnapshot pool_snapshot;
} }
