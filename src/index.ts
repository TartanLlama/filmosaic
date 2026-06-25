import express from "express";
import { getPosterData } from "./poster.js";
import { generateComposite, CellData } from "./generate.js";
import path from "path";
import { fileURLToPath } from "url";
import { decodeTemplate, encodeTemplate } from "./template.js";
import { readFile } from "fs/promises";
import { logger } from "./logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

interface Entry {
  label: string;
  letterboxdUrl: string;
}

const apiKey = (() => {
  const key = process.env.FILMOSAIC_TMDB_API_KEY;
  if (!key) {
    logger.error("TMDB API key not set");
    throw new Error("TMDB API key not set");
  }
  return key;
})();

async function generateMosaic(req: express.Request, res: express.Response) {
  try {
    logger.info("Generating mosaic");
    logger.debug("Request body", req.body);

    const { entries } = req.body as Entry[];

    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: "Entries array required" });
    }

    // Resolve TMDB data for each entry
    const resolved = await Promise.all(
      entries.map(async (entry) => {
        if (!entry.letterboxdUrl) {
          return {
            label: entry.label,
            title: null,
            year: null,
            posterUrl: null
          };
        }
        const tmdb = await getPosterData(new URL(entry.letterboxdUrl), apiKey);
        return {
          label: entry.label,
          title: tmdb.title,
          year: tmdb.year,
          posterUrl: tmdb.poster
        };
      })
    ) as CellData[];

    const pngBuffer = await generateComposite(resolved, 150);
    res.setHeader("Content-Type", "image/png");
    res.send(pngBuffer);
  } catch (err) {
    logger.error(err, "Failed to generate mosaic");
    res.status(500).json({ error: "Failed to generate mosaic" });
  }
}

async function generateTemplate(req: express.Request, res: express.Response) {
  try {
    logger.info("Generating template");
    logger.debug("Request body", req.body);
    const { entries } = req.body as string[];
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: "Entries array required" });
    }
    res.json({ template: encodeTemplate(entries) });
  } catch (err) {
    logger.error(err, "Failed to generate template");
    res.status(500).json({ error: "Failed to generate template" });
  }
}

async function serveIndex(req: express.Request, res: express.Response) {
  try {
    const template = req.query.t as string | undefined;
    const filePath = path.join(__dirname, "../public/index.html");
    let html = await readFile(filePath, "utf8");

    if (template) {
      try {
        decodeTemplate(template);
      } catch (err) {
        return res.status(400).send("Invalid template");
      }
      const categories = decodeTemplate(template);
      html = html.replace("<!-- INITIAL ENTRIES -->",
        categories.map((label: string) => `
        <div class="entry">
          <input type="text" placeholder="Category label" value="${label.replace(/"/g, '&quot;')}">
          <input type="text" placeholder="Letterboxd or image URL">
        </div>
        `).join(""));
    } else {
      html = html.replace("<!-- INITIAL ENTRIES -->", `
        <div class="entry">
          <input type="text" placeholder="Category label">
          <input type="text" placeholder="Letterboxd or image URL">
        </div>
        `);
    }

    res.setHeader("Content-Type", "text/html");
    res.send(html);
  }
  catch (err) {
    logger.error(err, "Failed to load index page");
    res.status(500).send("Failed to load page");
  }
}

// Helper to wrap async route handlers and catch errors
const asyncHandler = (fn: express.RequestHandler): express.RequestHandler => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

router.post("/api/generate", asyncHandler(generateMosaic));
router.post("/api/template", asyncHandler(generateTemplate));
router.get("/", asyncHandler(serveIndex));

const app = express();
app.use(express.json());
app.use(router);
// For static JS and CSS; the index is special-cased because it needs template injection
app.use(express.static(path.join(__dirname, "../public")));

// Global error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error(err, "Unhandled error");
  res.status(500).json({ error: "Internal server error" });
});

const port = process.env.FILMOSAIC_PORT || 3890;
app.listen(port, () => {
  logger.info(`Filmosaic running on port ${port}`);
});