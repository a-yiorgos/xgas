// The window icon, xgas.icon: a 48x48 X bitmap, now used as the favicon.
const SIZE = 48;
// One hex byte per 8 pixels, least significant bit leftmost.
const BITS =
  "ffffffffffff01008000008001008000008001c08000008001c080000080310080000080" +
  "310680000080010683300080010083300080010080000080c10080000080c10080000080" +
  "010080000080011880000080011880000080190080000080190080000080010080000080" +
  "010080000080010606000080010606000080010000000080010000000083010000030083" +
  "010c00030080010c00000080190000000080190000000080010080000080010080000080" +
  "010083000080010083000080010680000080010680000080010080000080310080000080" +
  "31008000008001008000008001008000008001308c00068001308c000680010080000080" +
  "010080000080310080000080310080000080010080000080010080000080ffffffffffff";

export function setIcon(): void {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = "black";
  for (let i = 0; i < SIZE * SIZE; i++) {
    const byte = parseInt(BITS.slice((i >> 3) * 2, (i >> 3) * 2 + 2), 16);
    if ((byte >> (i & 7)) & 1) ctx.fillRect(i % SIZE, Math.floor(i / SIZE), 1, 1);
  }
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = canvas.toDataURL();
  document.head.append(link);
}
