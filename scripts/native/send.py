"""Sends a signed update to a panel over the local network, as it is: npm run esphome -- --send <address>.

ESPHome's own tool compresses whatever file it is given. An update is compressed already and ends with its signature,
so it would be compressed once more, and the panel would find no signature at the end of what it stored. Here the
tool is told to leave the file alone. Called with the address of the panel and the file.

Only for a panel that checks signatures (its "Updates are" says signed). One that checks nothing would install the
file with its signature, and then needs the cable. npm run esphome -- --send makes sure of that first.
"""
import sys

from esphome import espota2
from esphome.__main__ import main

espota2.gzip.compress = lambda data, compresslevel=9: data
sys.argv = ["esphome", "upload", "--device", sys.argv[1], "--ota-port", "2040", "--file", sys.argv[2]]
sys.exit(main())
