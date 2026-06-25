import sharp from "sharp";
import fetch from "node-fetch";

/* 
  Functions for generating a mosaic image from a list of poster URLs and labels.
  The mosaic is generated as a grid of cells, each containing a poster image and a label.
  The number of columns is fixed at 5, and the number of rows is determined by the number of entries.
  Each cell has a fixed width, and the height is determined by the aspect ratio of the poster image (2:3) plus space for the label.
*/

const GRID_COLUMNS = 5;

export interface CellData {
  label: string;
  title: string | null;
  year: string | null;
  posterUrl: string | null;
}

async function loadPosterBuffer(url: string): Promise<Buffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch poster from ${url}: ${response.statusText}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const w of words) {
    if ((current + w).length <= maxChars) {
      current += (current ? " " : "") + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);

  return lines.slice(0, 2); // enforce max 2 lines
}

async function generateCell(
  entry: CellData,
  index: number,
  cellHeight: number,
  cellWidth: number,
  posterHeight: number,
  posterWidth: number,
  fontSize: number,
  lineHeight: number,
  maxChars: number,
  labelHeight: number
): Promise<sharp.OverlayOptions[]> {
  const { label, posterUrl } = entry;

  const posterRaw = posterUrl ?
    sharp(await loadPosterBuffer(posterUrl)).resize(posterWidth, posterHeight, { fit: "cover" }) :
    sharp({
      create: {
        width: posterWidth,
        height: posterHeight,
        channels: 3,
        background: { r: 255, g: 255, b: 255 }
      }
    }).png();

  // Resize into 2:3 box (I'm not sure if this is actually necessary,
  // since the TMDB posters are already 2:3, but just in case)
  const poster = await posterRaw
    .toBuffer();

  const col = index % GRID_COLUMNS;
  const row = Math.floor(index / GRID_COLUMNS);

  const x = col * cellWidth;
  const y = row * cellHeight;

  const posterData = {
    input: poster,
    top: y,
    left: x
  };

  const lines = wrapText(label, maxChars);
  const tspans = lines.map((line, i) => {
    const dy = i === 0 ? 0 : lineHeight;
    return `<tspan x="50%" dy="${dy}">${escapeXml(line)}</tspan>`;
  }).join("");

  const labelSvg = `
      <svg width="${cellWidth}" height="${labelHeight}">
        <style>
          text {
            fill: black;
            font-size: ${fontSize}px;
            font-family: sans-serif;
          }
        </style>
        <text
          x="50%"
          y="50%"
          text-anchor="middle"
          dominant-baseline="middle"
        >
          ${tspans}
        </text>
      </svg>
    `;

  const labelData = {
    input: Buffer.from(labelSvg),
    top: y + posterHeight,
    left: x
  };

  return [posterData, labelData];
}

export async function generateComposite(entries: CellData[], cellWidth: number): Promise<Buffer> {
  const rows = Math.ceil(entries.length / GRID_COLUMNS);

  const gap = 0;

  const posterWidth = cellWidth;
  const posterHeight = Math.floor(posterWidth * 1.5); // Assuming a 2:3 aspect ratio for posters

  const fontSize = Math.floor(posterHeight * 0.07);
  const lineHeight = Math.floor(fontSize * 1.2);
  const padding = Math.floor(fontSize * 0.5);

  const maxChars = Math.floor(cellWidth / (fontSize * 0.6)); // Rough estimate
  const labelHeight = lineHeight * 2 + padding * 2; // 2 lines of text + padding

  const cellHeight = posterHeight + labelHeight;

  const canvasWidth = GRID_COLUMNS * cellWidth + (GRID_COLUMNS - 1) * gap;
  const canvasHeight = rows * cellHeight + (rows - 1) * gap;

  let canvas = sharp({
    create: {
      width: canvasWidth,
      height: canvasHeight,
      channels: 3,
      background: "#f0f0f0"
    }
  }).png();

  const composites =
    (await Promise.all(entries.map((entry, index) =>
      generateCell(
        entry, index, cellHeight, cellWidth, posterHeight, posterWidth,
        fontSize, lineHeight, maxChars, labelHeight)))).flat();
  return canvas.composite(composites).png().toBuffer();
}

function escapeXml(str: string) {
  return str.replace(/[<>&'"]/g, c => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  }[c] as string));
}