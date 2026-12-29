# Tidepool: every word of the site

Every text a visitor reads on the site is here, page by page, in reading order: the welcome page, the install page, the brand sheet, the app and the page for a wrong address. Change a text here, then run `node site/build.mjs`; `node site/text.mjs check` says what is wrong, by key.

How this file is built, exactly:

- `## Page / Block` starts a block of texts. These headings are only for finding your way; they may be renamed or moved.
- `### key` starts a text. The key is how the code finds it: never change a key.
- Lines right under the key that start with `> ` are notes: where the text shows, how long it may be ("fits 60" means about 60 characters), or that it is a draft. They are never shown on the site.
- Then one empty line, then the text, up to the next `###` or `##`. One empty line between paragraphs; a text shown as one line has no paragraphs.
- Inside a text: `**bold**`, `*italic*`, `[words](address)` for a link, and backquotes for `code`. A backslash before one of these marks shows the mark itself.
- Words in braces, such as {area}, are filled in by the page: keep each one, exactly as written, where it belongs in the sentence. {root} is the way to the site's top folder, for links.
- One empty line between all of these parts, and the file ends with one empty line. `node site/text.mjs check` names any line that is not so.

## Everywhere

### name
> The project's name, as read by screen readers on the logo and as the app's name.

Tidepool

### common.open
> A button: opens the pool itself.

Open the pool

### common.qa
> A quiet line at the very end of the welcome page. Fits 60.

[QA Testing Panel]({root}qa/), for people who want to look closer.

### common.qa.short
> The same link, in the install page's last line. Fits 20.

QA Testing Panel

## Welcome / Page

### welcome.title
> The browser tab and search results. Fits 60.

Tidepool: a small sea that answers to your room

### social.alt
> Describes the picture that a chat or a social site shows beside a link to the site, for people who cannot see it.

A pool with koi seen from above, drawn three ways: as round LEDs, smooth, and as square pixels.

### welcome.description
> Search results and link previews. Fits 200.

A pool of fish and plants that runs in your browser or on a hardware LED matrix you build yourself. Warmth, humidity, PM2.5 and CO₂ from your Home Assistant sensors change how they live.

## Welcome / Hero

### hero.title
> The large heading over the water. Fits 45.

A personal pool that follows your room.

### hero.lede
> Under the heading. Fits 330.

A tide pool is what the sea leaves behind. This one runs in your browser or on a hardware LED matrix you build yourself. Its animals hatch, hunt, grow old, and your room's warmth, PM2.5 and CO₂ reach the water.

### hero.how
> A button: scrolls down to the drawing of the panel. Fits 16.

How it's built

### hero.install
> A button: opens the install page. Fits 20.

Install on a panel

### hero.github
> The name of a square button with GitHub's mark, for people who cannot see the picture: opens the repository.

The code on GitHub

### hero.hint
> In the corner over the water, with a mouse. Fits 50.

Click the water to feed · right click to startle

### hero.hint.touch
> The same, on a touch screen. Fits 50.

Tap the water to feed · hold to startle

### hero.another
> Read aloud for the round button that shows another area.

Another sea

### hero.another.now
> The same button, once an area shows. {area} is its name.

Another sea, now showing {area}

## Welcome / The panel, drawn

### build.label
> Read aloud for the whole drawing section.

How it is built

### build.plan
> Read aloud for the drawing.

Exploded drawing of a Pimoroni Cosmic Unicorn: first its back with the Pico W, the speaker, the battery socket and two Qw/ST sockets; then the front with its LEDs and keys, a printed diffuser and a printed frame. As you scroll they come together and a live pool shines through the diffuser, with more of the same pool around the panel.

### build.titleblock.name
> The drawing's title block, bottom corner. Fits 30.

Tidepool · panel assembly

### build.titleblock.note
> Fits 60.

Board approximated · printed parts not final

### build.prev
> Phone: the arrow left of the panel, read aloud.

Previous area

### build.next
> Phone: the arrow right of the panel, read aloud.

Next area

### build.more
> At the bottom of the screen while the lit panel holds still, before the night water. Fits 20.

Keep scrolling

### build.step.back.title
> Beside the drawing, one at a time as it turns. Fits 30.

The back.

### build.step.back.text
> Fits 80.

A Pimoroni Cosmic Unicorn, with Pico W that runs it all.

### build.step.parts.title

Three parts.

### build.step.parts.text

The panel, a printed diffuser and a printed frame.

### build.step.solder.title

Nothing to solder.

### build.step.solder.text

The Pico W comes fitted. The diffuser sits on the LEDs, the frame holds both.

### build.step.window.title

A window onto a larger pool.

### build.step.window.text
> Followed by the hint below.

Around the panel, more of the same pool: animals swim in and out of view.

### feed.hint
> After the text above, with a mouse. Fits 40.

Click to feed, right click to startle.

### feed.hint.touch
> The same, on a touch screen.

Tap to feed, hold to startle.

## Welcome / The parts

### part.pico.name
> The numbered list beside the drawing: a name, then a line. Names fit 25, lines 150.

Raspberry Pi Pico W

### part.pico.text

Runs the pool and ESPHome. Its Micro-USB and BOOTSEL button are used for installing.

### part.speaker.name

Speaker

### part.speaker.text

Round, 1 W, behind twelve holes in the board. Currently unused.

### part.battery.name

Battery socket

### part.battery.text

Power without the USB cable. Currently unused.

### part.qwst.name

Two Qw/ST sockets

### part.qwst.text

For adding sensors and other boards. Currently unused, but could add an air quality sensor.

### part.keys.name

Buttons A to D

### part.keys.text

A feeds, B next area, C new pool, D from eggs.

### part.sound.name

Sound, light and reset

### part.sound.text

Used for Wi-Fi setup, brightness control, and restart.

### part.unicorn.name

Cosmic Unicorn

### part.unicorn.text

204 mm square. 32 × 32 RGB LEDs 6 mm apart, a light sensor in the middle, the keys' labels at the edges.

### part.diffuser.name

Diffuser

### part.diffuser.text

Printed, coming soon. One cell per LED behind a thin face.

### part.frame.name

Frame

### part.frame.text

Printed, coming soon. A front and a back plate. The back has paddles that press the keys and an opening for USB and BOOTSEL.

## Welcome / The room's air

### tabs.label
> Phone: read aloud for the two tabs under the panel.

Under the panel

### tabs.air
> Phone: a tab. Fits 8.

Air

### tabs.areas
> Phone: a tab. Fits 8.

Areas

### air.head
> Over the four cards. Fits 60.

**The room's air.** Drag a slider to hold a value.

### air.mood
> Over the cards; {what} is one of the five lines below. Fits 70.

In the made-up room, sped up: {what}.

### air.mood.window

the window is open

### air.mood.dust

someone is sweeping

### air.mood.co2

CO₂ is building up

### air.mood.quiet

the room is quiet

### air.mood.people

people in the room

### air.mark.window
> Written on a graph where the window opened. Fits 8.

window

### air.mark.dust
> Written on a graph where someone swept. Fits 8.

dust

### air.co2.name
> A card's name. Fits 14.

CO₂

### air.co2.says
> Under the card, and read aloud with its slider. Fits 120.

Above 800 the animals pale and slow down and the water clouds; from 1400 they stop breeding.

### air.temp.name

Temperature

### air.temp.says
> {comfort} is the warmth at which nothing changes, in °C or °F.

At {comfort} nothing changes. Colder is bluer and slower; warmer is amber, livelier and hungrier.

### air.hum.name
> Has no card at present; it drifts with the made-up room.

Humidity

### air.hum.says

Plants grow taller in humid air and shrink back in dry air.

### air.pm.name

Fine dust

### air.pm.says

Above 8, silt drifts through the water and the light turns smoky.

### air.hour.name

Time of day

### air.hour.says

Dawn about 7, dusk about 20. At night the water darkens, plankton glows where something swims and some animals rest; on a panel the LEDs dim.

### air.dawn
> Under the time-of-day slider. Fits 6.

dawn

### air.dusk
> Fits 6.

dusk

### air.year.name
> Has no card at present.

Season

### air.year.says

The color of the light, how tall plants grow, how much is laid in spring and how lively it is follow the time of year.

### air.season.winter

Winter

### air.season.spring

Spring

### air.season.summer

Summer

### air.season.autumn

Autumn

### air.hold
> Read aloud for the play button beside a held slider; {reading} is the card's name.

Let {reading} drift again

### air.now.night
> Phone: one line under the cards, what the air does now, the strongest first. Each fits 70.

Night: the water darkens, plankton glows and some animals rest.

### air.now.stale.eggs

Stale air: the animals pale and slow, and none lay eggs.

### air.now.stale

Stale air: the animals pale and slow, the water clouds.

### air.now.dust

Dust: silt drifts by and the light turns smoky.

### air.now.warm

Warm: amber light, livelier and hungrier animals.

### air.now.cool

Cool: bluer light and slower animals.

### air.now.fine

Fresh air at the right warmth: the pool is as it should be.

## Welcome / Areas

### areas.label
> Read aloud for the section of areas.

Areas

### areas.head
> Over the small panels. Fits 50.

**Areas.** Choose one for the panel.

### areas.group
> Read aloud for the row of small panels.

Area

### areas.note
> Under them. {on} and {total} are numbers. Fits 70.

{on} of the {total} are on the panel; its B key shows the next.

### areas.away
> Over the areas the panel does not carry. Fits 45.

In the browser only, not on the panel

### areas.away.one
> Read aloud for one of those; {area} is its name.

{area}, not on the panel

## Welcome / What it is

### what.title

What it is

### what.alive.title

A pool that lives.

### what.alive.text

Every animal is a jointed skeleton that swims, schools, hunts, eats, lays eggs and grows old. Plants grow and sway.

### what.places.title

Thirteen places.

### what.places.text

A garden pond, a reef, a river, a kelp forest, the deep sea and more, with 34 kinds of animals.

### what.engine.title

One engine.

### what.engine.text

The simulation is written in C++. It runs on the panel, and in this page as WebAssembly: all pools here are live, not videos.

### what.code.title

Drawn by code.

### what.code.text

No pictures anywhere. Animals, plants and floors are built from code and data, and so is this page.

## Welcome / In your browser

### browser.title

In your browser

### browser.intro

The pool needs no hardware. Open it here, on a phone or a computer, and it lives on that screen.

### browser.feed.title

Watch and feed.

### browser.feed.text

Click or tap to drop food, and the fish come. All thirteen places are there to choose.

### browser.air.title

Change its air.

### browser.air.text

Set the CO₂, temperature, humidity and dust yourself, or let a made-up day in a room move them.

### browser.view.title

LEDs or smooth.

### browser.view.text

Show it as an LED panel of any size, or as the same picture on LEDs as fine as your screen.

### browser.app.title

Keep it as an app.

### browser.app.text

Install it from the browser on a phone or a computer. It works offline: everything is in the page.

### browser.aside

[Open the pool]({root}#pixel). It is the same engine as on the panel: the panel is this pool in a frame.

## Welcome / What reaches the water

### water.title

What reaches the water

### water.intro

Tidepool has no sensor of its own (yet). Through Home Assistant it reads the ones you already have, and the readings ease into the pool over a few minutes.

### water.co2.title
> Four short readings side by side, each over a small live graph. Titles fit 20, texts 230.

Stale air

### water.co2

Above about 800 ppm of CO₂ the animals slow down, turn more lazily, grow more slowly and lose their color, and a murky haze settles over the floor; above about 1,400 ppm they lay no eggs at all.

### water.warm.title

Warmth and cold

### water.warm

Warmth tints the light amber and makes everything hungrier, and the algae grow faster; cold tints it blue and slows the swimmers down.

### water.damp.title

Damp and dry

### water.damp

Damp air lets the plants grow tall, dry air keeps them short.

### water.dust.title

PM2.5

### water.dust

Fine dust drifts past as specks of silt and dims the light to a smoky brown.

### water.time

Time moves it as well. At night the water darkens, the panel dims, plankton lights up where something swims and each kind of animal rests or comes out. The seasons follow the date: they change the color of the light, how tall the plants get, how much is laid in spring and how lively the pool is. The cards above the panel show four of these readings; the pool page has every control, humidity and the season included.

## Welcome / What a panel needs

### needs.title

What a panel needs

### needs.unicorn.name

Choose your display

### needs.unicorn.text

Pimoroni Cosmic Unicorn (32 × 32) or Adafruit MatrixPortal S3 with a 64 × 64 HUB75 matrix.

### needs.cable.name

A USB cable and a USB power supply

### needs.cable.text

The cable for the first installation.

### needs.printer.name

A 3D printer

### needs.printer.text

For the diffuser and the frame. The printable parts are coming soon.

### needs.ha.name

Home Assistant, if you like

### needs.ha.text

The pool runs without it; with it, your sensors move the water.

## Welcome / Make your own

### make.title

Make your own

### make.browser.title

In your browser, now

### make.browser.open

**Open the pool.** [This link]({root}#pixel) is all it takes.

### make.browser.keep

**Keep it, if you like.** Use the browser's Install or Add to Home Screen, and it opens like an app, offline too.

### make.panel.title

On a panel

### make.panel.flash

**Put it on the panel.** Choose your board and follow its USB guide.

### make.panel.wifi

**Give it Wi-Fi.** From the install page over the USB cable, or with a phone through the panel's own network.

### make.panel.print

**Print and hang.** Diffuser on the LEDs, frame around both. The files are coming soon.

### make.panel.ha

**Add it to Home Assistant, if you like.** It finds the panel by itself. Name your room's temperature, humidity, CO₂ and fine dust sensors, and the water follows them.

### make.aside

[The install guide]({root}install/), step by step. To build the firmware yourself: `npm run esphome`. An animal, a plant or a whole place is one plain file: `npm run new -- species shark` writes a starting point.

## Welcome / Tidepool Card

### studio.name

Tidepool Card

### studio.tag

Home Assistant

### studio.intro

Tap the water to feed the fish. Count each species, see who visited recently and choose the order your habitats appear in. Open Room to see how your sensors affect the pool.

### studio.note

Try the card here. This pool lives in your browser. On your dashboard, the panel’s camera shows your own fish.

### studio.add

Add to Marketplace

### studio.guide

Setup guide

### studio.install

With firmware 1.1 or later, the panel adds its own camera through ESPHome. Download Tidepool Card from Marketplace, refresh your browser and add the card to a dashboard. If you have several panels, choose the **Area** entity for your panel. In **Room**, select a sensor to link it immediately. For species counts, recent visitor history, custom rotation and fades, use firmware and card version 1.2 or later.

With firmware and card version 1.3 or later, open **Settings** and drag **Habitat zoom** or type a percentage. Adjust **Beyond edges** to give animals room to swim offscreen. The diagram shows the visible water inside the full roaming area.

## Welcome / The end

### end.line
> The last screen, over the water as it brightens. Fits 60.

The water is still there when you come back.

### end.install
> A button beside "Open the pool". Fits 20.

Put it on a panel

## Welcome / Thanks and notes

### thanks.title

Thanks and notes

### thanks.livegrid.title

LiveGrid

### thanks.livegrid
> The owner's own words.

Tidepool was inspired by [LiveGrid](https://www.livegrid.tech/). If you have the money, please support them and buy theirs. It looks like a great product and is for a good cause. Their board acted as inspiration for this project, taking the air quality inputs and idea of fish animations and working to create a piece that I love staring at all day with new code, animals, areas, and more.

### thanks.abzu.title

Abzû

### thanks.abzu
> In "Thanks and notes", in the owner's words.

The idea also owes a lot to *Abzû*, the underwater game by Giant Squid. I love the ability to just sit down and have the game follow different fish as they swim and live their own lives and this serves as a lighter alternative to when I would just run it in the background to watch and admire.

### thanks.made.title

How this was made

### thanks.made

Most of this code was written by AI. I steered it, tested it heavily and reviewed a great deal of it, but I have by no means read every line. It started as a quick proof of concept and grew surprisingly quickly. I love fish and have many disparate feelings about AI, so I am **very slowly** working on a hand-coded alternative. I liked this one too much not to put it out there, and it makes a perfect gift for a family member.

### foot.code
> The link to the source code.

The code, on GitHub

### foot.licence

MIT license, © PhantomOffKanagawa. The firmware files also contain ESPHome, under the GPLv3.

### foot.offline

This page loads nothing from anywhere else: no pictures, fonts or scripts. The pools are the engine itself.

## Install / Page

### install.title
> The browser tab. Fits 60.

Install Tidepool

### install.description
> Search results and link previews. Fits 160.

Install Tidepool on a Cosmic Unicorn or a MatrixPortal S3 and connect it to Wi-Fi.

### install.home
> Read aloud for the logo in the top bar, which leads to the welcome page.

Tidepool, about

### install.heading

Put it on a panel

### install.intro

Choose your board for the correct firmware and USB instructions.

### install.more
> After the list of boards.

Both run the same pool and Tidepool Card.

## Install / MatrixPortal S3

### board.matrix.name

Adafruit MatrixPortal S3

### board.matrix.about

64 × 64 HUB75 RGB matrix with an 8 MB MatrixPortal S3.

### matrix.prepare

Connect the matrix

### matrix.wiring

With power disconnected, fit the controller to the matrix input, check the E address jumper against your panel and connect the panel power leads. Use a supply rated for your matrix. Connect the controller to your computer with a USB-C data cable.

### matrix.flash

Install the factory image

### matrix.web

Open ESPHome Web

### matrix.instructions

Use Chrome or Edge. Select **Connect**, choose the MatrixPortal serial port, then **Install** and select the downloaded `.factory.bin`. Installing replaces the existing program. If it cannot connect, hold **Boot**, tap **Reset**, then release **Boot** and retry. Tap **Reset** after installation and disconnect the browser flasher before using the controls below.

### matrix.hotspot

Join **Tidepool** with the password shown on the panel. Open `http://4.3.2.1` if the setup page does not open automatically. Hold Up for a second and release to show the password again, or hold Down and release for a QR code. Hold both for two seconds to switch off the hotspot.

### matrix.up

Up

### matrix.down

Down

### matrix.reset

Reset restarts the panel. Use the USB settings above or Home Assistant for the other controls.

## Install / Cosmic Unicorn

### board.unicorn.name

Pimoroni Cosmic Unicorn

### board.unicorn.about

32 × 32 RGB LEDs with a Raspberry Pi Pico W on board.

### install.download
> The download button. {file} is the file's name.

Download {file}

### install.download.missing
> Beside the file's name when there is no download yet.

The download will be here.

### step.download.title

Download the firmware

### step.download.text

One file for every Cosmic Unicorn provides the pool and ESPHome device.

### step.bootsel.title

Hold BOOTSEL and plug it in

### step.bootsel.text

BOOTSEL is the small button on the Pico W, on the back of the panel in the bottom corner, right beside the USB socket at the side of the board. Hold it down while you plug the USB cable into the panel and your computer, then let go.

Your computer shows a new drive named `RPI-RP2`. If it does not, unplug and try again, holding the button a moment longer.

### step.drag.title

Drag the file onto RPI-RP2

### step.drag.text
> {file} is the firmware file's name.

Copy `{file}` onto the drive. The drive goes away by itself, the panel restarts, and the pool appears within a few seconds.

Your computer may complain that the drive was removed without ejecting it. That is normal here.

### step.wifi.title

Give it your Wi-Fi

### step.wifi.text

The pool can run without Wi-Fi. With it, Home Assistant can find the panel and the panel knows the date, for day, night and the seasons. Two ways:

### step.wifi.usb

From this page, over the USB cable

### step.wifi.phone

With another device, through the panel's own network

### hotspot.opens

While the panel has no Wi-Fi it opens a network of its own named **Tidepool**. For two minutes its LEDs show WI-FI, TIDEPOOL and the password: twelve letters in two lines of six. Every panel makes its own password.

### hotspot.keys

The keys are on the back edge of the panel; a key acts when you let go of it. **Volume +** shows the password again for two minutes. **Volume −** shows a QR code that a phone's camera can scan to join; but since bare LEDs are too dotted for a camera it often doesn't scan. The password always works. While either shows, the brightness keys make it brighter or dimmer.

### hotspot.page

Once joined, a phone opens the panel's page by itself, as in a hotel, or says "Sign in to Wi-Fi network". The page has two buttons. **Connect it to your Wi-Fi**: choose your Wi-Fi and type its password; the panel then leaves its own network and joins yours. **Change its settings**: every setting, without Home Assistant. If no page opens, go to `http://4.3.2.1` in the browser.

When the panel could not join your Wi-Fi, that first page says why in a sentence, such as that the password was not accepted. The panel joins Wi-Fi on 2.4 GHz with WPA2.

### hotspot.off

Rather keep the pool off Wi-Fi? Hold both volume keys for two seconds: HOTSPOT OFF shows, and the panel opens no network of its own, also after a power cut. A press of volume + or volume − opens it again. On a panel that is already on your Wi-Fi this changes nothing about that connection.

### step.settings.title

Settings over the cable, if you like

### step.settings.text

Every setting Home Assistant has can also be read and changed here, over the USB cable, without Wi-Fi: the area, the speed, the brightness, the sensors to follow and the rest. The page shows what this panel has, so newer settings appear by themselves. The panel's own web page has them too: **Change its settings** on its own network, or its address on your Wi-Fi.

With firmware 1.3 or later, **Habitat zoom** starts at 75% on MatrixPortal S3 and 100% on Cosmic Unicorn. Choose 50% to see more water or 150% for a closer look. Your animals and eggs stay in the pool.

### step.settings.ha
> The one line on Home Assistant as the fullest way.

Home Assistant is the fullest way to set up the panel: every setting, a history of each, and the water moving with your sensors.

### step.ha.title

Add it to Home Assistant, if you like

### step.ha.text

When the panel and Home Assistant are on the same network, Home Assistant finds the panel by itself through ESPHome: add it when it is offered. On another network, or if you prefer, add it by hand: Settings, Devices & services, Add integration, ESPHome, and enter the panel's address, which your router lists under a name beginning with `tidepool`. Choose your room’s sensors during setup or link them later in Tidepool Card.

Without Home Assistant the pool runs all the same, and the keys on the panel work.

### keys.title

Panel buttons

### keys.a

feeds the fish

### keys.b

shows the next area

### keys.c

fills the pool anew

### keys.d

starts it from eggs

### keys.sleep.name

Sleep

### keys.sleep

turns the LEDs off and on

### keys.bright.name

Brightness + and −

### keys.bright

brighter and dimmer; Home Assistant shows the new value

### keys.reset.name

Reset

### keys.reset

restarts the panel

### keys.erase

To erase everything (Wi-Fi, Home Assistant's key, every pool and every setting), hold both brightness keys. After a second and a half the picture turns red, says ERASE and counts down from 10. Let go to stop. At the end the panel restarts as new, with its own network open again.

## Install / Drawings

### fig.download
> Read aloud for the drawing of the file.

A firmware file with the ending .uf2

### fig.bootsel
> Read aloud for the drawing of the back of the panel.

The back of the panel: the Pico W lies along the bottom edge in the right corner, its USB socket at the side of the board; hold its BOOTSEL button, beside the socket, while the USB cable goes in.

### fig.bootsel.hold
> Written under the drawing. Fits 22.

hold, then plug in

### fig.drive
> Read aloud for the drawing of the drive.

A drive named RPI-RP2: drag the file onto it

### fig.wifi
> Read aloud for the drawing of the two ways.

Two ways to give it Wi-Fi: over the USB cable from a computer, or with a phone through the panel's own network, whose name and password the panel shows on its LEDs (the password here is only an example)

### fig.wifi.usb
> Written under the computer. Fits 12.

over USB

### fig.wifi.leds
> Written under the panel. Fits 14.

on its LEDs

### fig.wifi.example
> Fits 20.

(example password)

## Install / Wi-Fi and the log over USB

### usb.connect
> The Improv Wi-Fi button. Fits 32.

Connect to the panel over USB

### usb.unsupported
> In place of the button where the browser cannot do it.

This browser cannot talk to devices on USB. Use Chrome or Edge on a computer, or the phone way below.

### usb.note

Works in Chrome and Edge on a computer, not on iPhone or iPad. Leave the panel plugged in after step 3, press the button and choose the panel in the list your browser shows. It finds your networks; you choose one and type its password. The password goes to the panel and is not kept anywhere else.

### usb.done

The panel is on your Wi-Fi. Home Assistant will offer to add it.

### usb.none

No panel answered. Is it plugged in and showing the pool, not the RPI-RP2 drive?

### log.show
> A button beside the Wi-Fi button. Fits 16.

Show the log

### log.hide

Hide the log

### log.label
> Read aloud for the log.

The panel's log

### log.unsupported

The log needs a browser that can open USB serial ports: Chrome or Edge on a computer. Firefox, Safari and phones cannot. Once the panel is on Wi-Fi, ESPHome's own tools and Home Assistant's ESPHome add-on show the same log over the network.

### log.idle

Not connected

### log.open

Connected: the panel's log, live

### log.lost

The panel went away. Plug it in again and press Show the log.

### log.paused
> While the Wi-Fi window has the port.

Paused while the Wi-Fi window is open

### log.pause
> The log's buttons. Each fits 12.

Pause

### log.goon

Go on

### log.clear

Clear

### log.copy

Copy

### log.copied
> {n} is a number.

Copied {n} lines

### log.nocopy

The browser did not allow copying

### log.save

Save as file

### log.close

Close

### port.none

No port chosen.

### port.fail
> {error} is the browser's own message.

Could not open the port: {error}

## Install / Settings over USB

### set.open
> A button. Fits 20.

Open the settings

### set.close

Close the settings

### set.again

Read them again

### set.first

Plug the panel in, showing the pool, and press the button. Chrome or Edge on a computer.

### set.unsupported

Settings over USB need Chrome or Edge on a computer. Without them: Home Assistant, or the panel's keys.

### set.asking

Asking the panel…

### set.connected
> {name}, {version} and {n} come from the panel.

Connected: {name} {version}, {n} things

### set.noanswer

No answer. Is the panel showing the pool, with this firmware or newer?

### set.said
> {error} is the panel's own word for what went wrong.

The panel said: {error}

### set.lost

The panel went away. Plug it in again and open the settings.

### set.idle

Not connected

### set.group.main
> Headings over the settings, as Home Assistant sorts them.

The pool

### set.group.config

Settings

### set.group.diagnostic

Readings and diagnostics

### set.sending
> Under a setting while it is sent. Each fits 24.

sending…

### set.done

set

### set.pressed

done

### set.refused
> {error} is the panel's own word.

refused: {error}

### set.value.on
> A switch's value on its card. Fits 6.

on

### set.value.off

off

### set.on
> Beside a switch.

On

### set.save
> Beside a text field.

Save

### set.brightness
> Read aloud for a light's brightness slider; {name} is the light's name.

{name} brightness

### set.sure
> Asked before restart, reset or erase; {name} is the button's name.

{name}: are you sure?

### foot.firmware
> The install page's footer.

The firmware is built from the project's code with `npm run esphome`, if you would rather make it yourself.

### foot.improv

The Wi-Fi set-up on this page is Improv over serial, by the makers of ESPHome: [notices and licenses]({root}NOTICES.txt).

### foot.about

About Tidepool

## Brand sheet

### brand.title

Tidepool: logo and icons

### brand.inuse
> A small label beside the logo or icon in use.

in use

### brand.logo.title

The logo

### brand.logo.about

The word in plain letters of one weight, with water in the bowl of its p, drawn as paths so that it looks the same on every machine. At a large size, at the hero's and at the header's, on dark and on light. The favicon and the app icon are that p.

### brand.plain.title

The word without the water

### brand.icons.title

Other icons, drawn from above like the pool

### brand.icons.about

Each at 16, 32, 64 and 512 pixels and as a phone masks it, then at 16 on a light tab bar. Any of them can be the favicon and app icon instead.

### brand.marks.title

The words with a mark in them

### brand.half
> Under the largest icon; {n} is its size.

{n}, shown at half

### brand.masked

app, masked

### brand.tab
> A browser tab drawn with the icon.

Tidepool: install

### brand.code.icon
> {id} is the icon's name in the code.

BRAND = '{id}' in site/brand.mjs

### brand.code.mark

BRAND = '{id}' (its icon only)

### brand.pools.name

Two pools

### brand.pools.about

The two o of "pool" are two little pools, half full of water; the second has a lit cell in it. The favicon is that second o alone.

### brand.bowl.name

Water in the p

### brand.bowl.about

The bowl of the p holds the water. The favicon is the p.

### brand.led.name

A lit dot

### brand.led.about

The dot of the i is one lit LED. The favicon is the i: a stem under a lit square.

### brand.panel.name

A panel o

### brand.panel.about

The last o is a little panel of four cells, one of them lit. The favicon is that panel.

### brand.koi.name

Koi

### brand.koi.about

One koi turning, orange and white on the dark water. At 16 pixels the curve and the orange head still read; the side fins do not.

### brand.koi-pair.name

Two koi circling

### brand.koi-pair.about

Two koi following each other round. Busy at 16 pixels: two blobs, the colors only.

### brand.koi-cells.name

Koi in LEDs

### brand.koi-cells.about

A koi as the panel draws one: 8 x 8 cells. Reads at every size, and says LED panel too; less of a drawing.

### brand.pad.name

Lily pad

### brand.pad.about

A round pad with its notch, green on the dark water. The simplest; clear at 16 pixels.

### brand.pad-flower.name

Lily pad with a flower

### brand.pad-flower.about

The pad with a small pink flower on it. At 16 pixels the flower is a pink dot, which is still enough.

### brand.pad-ripple.name

Lily pad and a ripple

### brand.pad-ripple.about

A smaller pad inside a ring of moving water. The ring blurs into the pad at 16 pixels.

## The app

### app.description
> When the pool is installed as an app. Fits 120.

A small sea of fish and plants, in your browser and on an LED panel, that answers to your room.

### app.about
> A quiet link at the bottom of the pool page's panel of controls.

About Tidepool, and how to put it on a panel

### app.co2
> The pool page's tooltip on its CO₂ slider.

Much CO₂ slows the animals and takes their color

## A wrong address

### lost.title

Tidepool: not here

### lost.text

Nothing lives at this address.

### lost.home

Back to the pool

### lost.about

About Tidepool
