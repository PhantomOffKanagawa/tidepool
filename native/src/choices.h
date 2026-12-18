// What can be chosen on the panel from a list, in the order of the lists that Home Assistant shows (scripts/native/esphome.mjs writes those).
#pragma once
/** How often a rare guest comes, as chosen in Home Assistant: the first is as designed (guests in pool.config.mjs), 0 never. Their names are in scripts/native/esphome.mjs. */
constexpr int GUEST_CHOICES = 8; constexpr float GUEST_MINUTES[GUEST_CHOICES] = {-1, 0, 10, 60, 180, 1440, 4320, 10080};
/** How often an animal is named, in the same way (names in pool.config.mjs). */
constexpr int NAME_CHOICES = 7; constexpr float NAME_SECONDS[NAME_CHOICES] = {-1, 0, 30, 60, 300, 900, 3600};
/** How long a life takes, as times ten minutes (LIFE in src/app/hash.js). */
constexpr int LIFE_CHOICES = 5; constexpr float LIFE_TIMES[LIFE_CHOICES] = {1, 6, 36, 1008, 4320};
/** Days until the last plant of a new pool is grown. */
constexpr int GROWN_IN = 21;
