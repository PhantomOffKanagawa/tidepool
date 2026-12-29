// POOL_HOT(name): runs from RAM on the device, because flash is slow when both cores use it.
// POOL_SLOW skips optional skeletal detail on processors without an FPU.
#pragma once
#ifdef PICO_ON_DEVICE
#include "pico.h"
#define POOL_HOT(name) __attribute__((noinline, section(".time_critical.hot"))) name
#else
#define POOL_HOT(name) name
#endif
#ifndef POOL_SLOW
#ifdef PICO_ON_DEVICE
#define POOL_SLOW 1
#else
#define POOL_SLOW 0
#endif
#endif
