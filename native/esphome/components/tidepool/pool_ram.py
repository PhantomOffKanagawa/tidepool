"""Puts the code that draws into memory: flash is slow when both cores read it. Runs while PlatformIO builds."""
Import("env")  # noqa

FAST = "*canvas.cpp.o *chain.cpp.o"
# Measured in December 2026 on a 32x32 panel, the work for a picture of a reef with 24 to 29 animals and the memory free with
# Home Assistant connected: both in memory 21.6 ms and 28 KB; only canvas 23.8 ms and 34 KB; only chain 26.5 ms and 35 KB;
# neither 29.7 ms and 42 KB. A picture has 33 ms. With parts.cpp too it is 8% faster, and too little memory is left.

def place(source, target, env):
    path = env.subst("$BUILD_DIR/memmap_default.ld")
    with open(path) as f:
        script = f.read()
    if FAST in script:
        return
    placed = script.replace("EXCLUDE_FILE(*libgcc.a: ", f"EXCLUDE_FILE({FAST} *libgcc.a: ", 1)  # out of .text, so that .data takes it
    if placed == script:
        raise RuntimeError("The linker script of arduino-pico has changed: see pool_ram.py")
    with open(path, "w") as f:
        f.write(placed)


env.AddPostAction("$BUILD_DIR/memmap_default.ld", place)  # noqa
