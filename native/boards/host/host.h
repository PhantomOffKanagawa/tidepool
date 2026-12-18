// What only the board on a computer has, for the program that tries it (main.cpp).
#pragma once
#include <cstddef>
#include <cstdint>
namespace host {
/** Before the panel starts: how many LEDs, and how many bytes the pool may take (0: as many as it needs). */
void size(int cols, int rows, size_t most);
/** Before the panel starts: the file of the computer that the store is read from and kept in. Without one it is forgotten when the program ends. */
void store(const char *path);
/** What the second core does on a chip. */
void begin(); void turn();
/** The keys that are held from now on (bits as board::keys). */
void press(uint32_t keys);
/** Before the panel starts: where the row of random numbers begins. */
void seed(uint32_t first);
/** What the LEDs show, and how bright. */
const uint8_t *shown(); float brightness();
/** The size of a file in the store, -1 when there is none. */
int file(const char *name);
}
