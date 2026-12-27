# Tushar Nadavadekar | Portfolio

A one-page portfolio told as a journey. Scrolling drives you through 13 chapters: hiking, scooty, bike, car, SUV, bus, bullet train, boat, cruise ship, small plane, big plane, jet and rocket.
Plain HTML, CSS and JS: no build step and no dependencies (fonts come from Google Fonts).

## Files
- `index.html`: all content. Each `<section class="leg">` is a chapter; `data-vehicle` and `data-tone` pick its vehicle and colours
- `css/style.css`: layout, colours and type
- `js/vehicles.js`: the 13 vehicle drawings
- `js/journey.js`: scroll timeline, landscapes and transitions
- `js/main.js`: counters and the interactive figures

## Run locally
```powershell
python -m http.server 5500
```
Then open http://localhost:5500

## Deploy
GitHub Pages serves the root of `main` at https://tusharnadavadekar.github.io/portfolio/. Pushing to `main` updates the site.