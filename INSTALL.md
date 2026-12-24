# Installing xgas

The application is one static file, `dist/index.html`, with no external
requests.

## 1. Build

Needs Node.js 22.18 or later.

```sh
npm ci
npm run check    # type check, tests, and build to dist/index.html
```

## 2. Serve with Python

Run in the checkout:

```sh
python3 -m http.server 8081 --directory dist
```

Then open `http://<host>:8081/`. Press Ctrl+C to stop it.

It listens on all network interfaces; add `--bind 127.0.0.1` to allow only this
machine. After changing the source, run `npm run build` and reload the page.

To keep it running after you log out:

```sh
nohup python3 -m http.server 8081 --directory dist > xgas-http.log 2>&1 &
pkill -f 'http.server 8081'    # stop it later
```

Python's server is meant for trying things out, not for a public site.
