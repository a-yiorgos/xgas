// Bundles src/ into one self-contained file, dist/index.html.
//   node build.mjs           build once
//   node build.mjs --serve   rebuild on every page load, http://127.0.0.1:8000
//                            (set HOST and PORT to change the address)
import { build } from "esbuild";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";

async function render() {
  const [js, css, license, template] = await Promise.all([
    build({
      entryPoints: ["src/main.ts"],
      bundle: true,
      minify: true,
      write: false,
      format: "iife",
      target: "es2022",
      loader: { ".txt": "text" },
    }).then((r) => r.outputFiles[0].text),
    readFile("src/style.css", "utf8"),
    readFile("LICENSE", "utf8"),
    readFile("src/index.html", "utf8"),
  ]);
  // Function replacements, so "$" in the code is not treated as a pattern.
  return template
    .replace("INLINE_LICENSE", () => license.trim())
    .replace("/*INLINE_CSS*/", () => css)
    .replace("/*INLINE_JS*/", () => js.replaceAll("</script", "<\\/script"));
}

if (process.argv.includes("--serve")) {
  const port = Number(process.env.PORT ?? 8000);
  const host = process.env.HOST ?? "127.0.0.1";
  createServer(async (_req, res) => {
    try {
      const html = await render();
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html);
    } catch (err) {
      res.writeHead(500, { "content-type": "text/plain" }).end(String(err));
    }
  }).listen(port, host, () => console.log(`http://${host}:${port}/`));
} else {
  const html = await render();
  await mkdir("dist", { recursive: true });
  await writeFile("dist/index.html", html);
  console.log(`dist/index.html ${(html.length / 1024).toFixed(1)} kB`);
}
