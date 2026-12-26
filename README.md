![A 3D runner follows a red track through trees while distance, time and pace count up](media/run.gif)

# Runback

Drop in the file from a run and get a vertical 3D video of it. Your route becomes a running track, hills included, and a runner covers it with your real pace.

**[Open Runback](https://ishu-dev.github.io/runback/)** (nothing to install, no account) or [watch the full sample](media/run.mp4)

![The page: preview on the left, file, title, colour, shape and length on the right](media/page.png)

## Use it

1. On the Strava website, open the run, press the three dots and pick **Export GPX**. Garmin Connect exports GPX and TCX too.
2. Drop the file on the page.
3. Change the title, track colour, shape (9:16 or 4:5) and length (10, 15 or 25 seconds).
4. Press **Make the video**. It saves an MP4 at 30 frames a second. The 15 second sample took 7 to 13 seconds on an Apple silicon Mac.

The video has no sound, so add music in Instagram.

Your run never leaves your device. The video does show the shape of the route, including where it starts and ends, so think twice before posting a run from your front door.

## How the numbers are worked out

- **Time** is moving time. A stretch slower than half a metre a second counts as a stop.
- **Pace** is averaged over 300 metres around the runner, so GPS jumps do not make it flicker.
- **Climb** ignores rises under 2 metres. Strava uses its own map heights, so its figure can differ.
- The fastest full kilometre gets the yellow board. Runs over 14 km show fewer boards.
- Hills are drawn taller than they are, and the track is far wider than the road.

A file without times still gives a video, with no time or pace. A treadmill run has no route, so there is nothing to draw.

## Run it yourself

```
git clone https://github.com/Ishu-dev/runback
cd runback/docs && python3 -m http.server
```

`PW=<path to playwright-core> node tools/check.mjs <folder>` drives the page in Chrome, tries good and broken files, makes a video and checks it with ffprobe. `tools/sample.py` rebuilds the sample run.

Making the MP4 needs WebCodecs: current Chrome, Edge or Safari. Only Chrome has been tested.

## Credits

The sample follows real roads in Kodaikanal, © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL), routed by [OSRM](https://project-osrm.org), with SRTM heights. The runner and the times are invented. The figure comes from [Shuffle](https://github.com/Ishu-dev/shuffle-workout). Built with [three.js](https://threejs.org) and [mp4-muxer](https://github.com/Vanilagy/mp4-muxer), both MIT. Barlow is under the SIL Open Font License. Not connected with Strava or Garmin.

MIT licence.
