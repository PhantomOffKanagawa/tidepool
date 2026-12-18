// HOT(name): runs from RAM on the device, because flash is slow when both cores use it.
// POOL_SLOW: 1 where drawing is slow, which is a processor without floating-point hardware such as a Pico W's. Floor plants are then drawn bit by
// bit over several pictures (plants.cpp), and the skeletons that only a page shows are left out (parts.cpp). A Pico is slow and everything else
// is not, unless the build of a board says -DPOOL_SLOW=0 or -DPOOL_SLOW=1.
#pragma once
#ifdef PICO_ON_DEVICE
#include "pico.h"
#define HOT(name) __attribute__((noinline, section(".time_critical.hot"))) name
#else
#define HOT(name) name
#endif
#ifndef POOL_SLOW
#ifdef PICO_ON_DEVICE
#define POOL_SLOW 1
#else
#define POOL_SLOW 0
#endif
#endif
