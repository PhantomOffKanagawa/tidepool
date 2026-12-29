#include "pool_api.h"
#include "pool.h"
#include <cassert>
#include <cstdio>
#include <cstdlib>
#include <vector>

int main(int argc, char **argv) {
  const int side = atoi(argv[1]);
  auto size = Pool::fit(side, side);
  size.zoomable = true;
  const auto bytes = Pool::needs(size);
  fprintf(stderr,"%d LEDs: %zu bytes\n", side, bytes);
  assert(bytes <= (side == 32 ? 96 : 256) * 1024);
  std::vector<uint8_t> memory(bytes);
  Pool p;
  assert(p.begin(size, memory.data(), bytes));
  p.set(p.settings());
  Pool::seed(17);
  assert(!p.zoom(49) && !p.zoom(91) && !p.zoom(155));
  for (int i = 0; i < Pool::areas(); ++i) {
    assert(p.zoom(100));
    p.area(i);
    p.feed(60, 90);
    auto &w = p.world();
    const int animals = p.animals();
    const auto first = w.creatures[0];
    for (int z = 50; z <= 150; z += 5) {
      assert(p.zoom(z));
      assert(fabsf(p.side() - 18000.f / z) < .001f);
      assert(p.animals() == animals);
      if (first.used) assert(fabsf(w.creatures[0].x - first.x * 100 / z) < .01f);
      assert(p.picture(0));
    }
    assert(p.zoom(75));
    assert(first.used);
    w.eggs[0] = {true, first.g, 80, 100, 2, 20, .5f};
    std::vector<uint8_t> save(p.saveRoom());
    const int n = p.save(save.data(), save.size());
    assert(n && p.zoom(100) && p.load(i, save.data(), n));
    assert(w.eggs[0].used && fabsf(w.eggs[0].x - 60) < .01f && fabsf(w.eggs[0].y - 75) < .01f);
    assert(p.picture(0));
  }
}
