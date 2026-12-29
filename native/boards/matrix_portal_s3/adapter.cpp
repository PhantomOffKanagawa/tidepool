#include "adapter.h"
#include "pool_api.h"
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_random.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

namespace tidepool_s3 {
static Pool pool;
static PoolClock clock;
static bool ready;
static int64_t last, opened, report;
static unsigned frames;
static const char *const TAG = "tidepool";

static void open(int area) {
  pool.area(area);
  opened = esp_timer_get_time();
  ESP_LOGI(TAG, "Habitat %s, %d animals", Pool::areaId(area), pool.animals());
}

static bool start() {
  const auto size = Pool::fit(64, 64);
  const size_t bytes = Pool::needs(size);
  void *ram = heap_caps_calloc(1, bytes, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT);
  if (!ram || !pool.begin(size, ram, bytes)) {
    ESP_LOGE(TAG, "Cannot start pool (%u bytes): %s", (unsigned)bytes, ram ? pool.why() : "no PSRAM");
    return false;
  }
  Pool::seed(esp_random());
  pool.set(pool.settings());
  pool.sense(PoolReadings{});
  ESP_LOGI(TAG, "64x64 RGB, pool %u bytes in PSRAM, %d habitats", (unsigned)pool.holds(), Pool::areas());
  open(Pool::areaOf("reef"));
  last = report = opened;
  return true;
}

void feed() {
  if (ready) { pool.feed(); ESP_LOGI(TAG, "Fed the pool"); }
}
void next() {
  if (ready) open((pool.area() + 1) % Pool::areas());
}

const uint8_t *frame() {
  static const bool started = start();
  if (!started) return nullptr;
  ready = true;
  const int64_t now = esp_timer_get_time();
  if (now - opened >= 60000000) next();
  const int ticks = clock.advance((now - last) * 1e-6f, 1.f);
  last = now;
  for (int i = 0; i < ticks; ++i) pool.step(PoolClock::STEP);
  auto *rgb = pool.picture(clock.ahead());
  ++frames;
  if (now - report >= 5000000) {
    unsigned lit = 0;
    for (int i = 0; i < 64*64*3; i += 3) if (rgb[i] || rgb[i+1] || rgb[i+2]) ++lit;
    ESP_LOGI(TAG, "%s %d animals, %.1f fps, %u lit, internal free %u, stack margin %u",
      Pool::areaId(pool.area()), pool.animals(), frames * 1e6 / (now-report), lit,
      (unsigned)heap_caps_get_free_size(MALLOC_CAP_INTERNAL), (unsigned)uxTaskGetStackHighWaterMark(nullptr));
    frames = 0;
    report = now;
  }
  return rgb;
}
}
