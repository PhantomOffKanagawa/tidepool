# Reads the QR code of the panel's own network the way a phone would, on this computer: python scripts/native/read-code.py <folder for the pictures>
# It compiles the pool's side of the firmware with the board of a computer (as test/boards.test.mjs does), lets it show the password screen and the
# code, writes both as pictures (plain squares, and round dots with dark between them as bare LEDs are), and reads the code in four of them with
# zxing. It is not a test of the repository, because it needs two packages that the repository does not: in a virtual environment of its own,
#   python3 -m venv <somewhere> && <somewhere>/bin/pip install zxing-cpp pillow && <somewhere>/bin/python scripts/native/read-code.py <folder>
# The password is the one a computer's dice give, not that of any panel.
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFilter
import zxingcpp

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
out = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
os.makedirs(out, exist_ok=True)
part, boards, src = os.path.join(root, 'native/esphome/components/tidepool'), os.path.join(root, 'native/boards/host'), os.path.join(root, 'native/src')
engine = [os.path.join(src, f + '.cpp') for f in 'behaviors systems world chain parts plants relations kit canvas render saves pool_api'.split()]
with tempfile.TemporaryDirectory() as tmp:
    panel = os.path.join(tmp, 'panel')
    subprocess.run(['g++', '-O2', '-std=c++17', '-I' + src, '-I' + part, '-I' + boards, '-o', panel, *engine, os.path.join(part, 'pool_panel.cpp'), os.path.join(part, 'store.cpp'), os.path.join(boards, 'board.cpp'), os.path.join(boards, 'main.cpp')], check=True)
    words = ['run', '1000', 'ppm', os.path.join(tmp, 'password.ppm'), 'keys', '256', 'run', '300', 'keys', '0', 'run', '300', 'say', 'ppm', os.path.join(tmp, 'code.ppm'), 'run', '121000', 'ppm', os.path.join(tmp, 'pool.ppm')]
    said = subprocess.run([panel, 'hotspot', '-', '1', '-', '1', *words], check=True, capture_output=True, text=True).stdout
    password = said.split(' password ')[1].split()[0]
    expected = 'WIFI:T:WPA;S:Tidepool;P:' + password + ';;'
    SIZE = 16  # pixels for one LED
    views = {}
    for name in ('password', 'code', 'pool'):
        leds = Image.open(os.path.join(tmp, name + '.ppm')).convert('RGB')
        w, h = leds.size
        squares = leds.resize((w * SIZE, h * SIZE), Image.NEAREST)
        dots = Image.new('RGB', (w * SIZE, h * SIZE), (8, 8, 8))
        pen = ImageDraw.Draw(dots)
        for y in range(h):
            for x in range(w):
                color = leds.getpixel((x, y))
                if sum(color):
                    pen.ellipse((x * SIZE + 3, y * SIZE + 3, x * SIZE + SIZE - 4, y * SIZE + SIZE - 4), fill=color)
        squares.save(os.path.join(out, name + '.png'))
        dots.save(os.path.join(out, name + '-leds.png'))
        views[name] = (squares, dots)
squares, dots = views['code']
wrong = 0
for how, picture, must in (('as squares', squares, True), ('as round LEDs, out of focus', dots.filter(ImageFilter.GaussianBlur(5)), True), ('as round LEDs, sharp', dots, False), ('as round LEDs, small and a little out of focus', dots.resize((200, 200), Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.2)), False)):
    found = zxingcpp.read_barcodes(picture)
    right = bool(found) and found[0].text == expected
    print(f'{how}: {"read, and it says what it should" if right else "read, but it says something else" if found else "not read"}{"" if must or right else " (bare LEDs: expected of this reader)"}')
    wrong += must and not right
print(f'pictures in {out}')
sys.exit(1 if wrong else 0)
