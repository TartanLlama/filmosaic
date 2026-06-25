import fetch from "node-fetch";
import * as cheerio from "cheerio";

/* 
 Functions for fetching poster data from TMDb, via Letterboxd URLs. 
 If the URL is not a Letterboxd URL, it is assumed to be a direct image URL and returned as-is.
 We don't currently use the title or year information, but we fetch it in case we want to display 
 it in the future.
*/

async function getTmdbIdFromLetterboxd(url: URL): Promise<string> {
  // Letterboxd stores the TMDb ID in a data attribute on the body tag of the film page
  const html = await fetch(url.href).then(r => r.text());
  const $ = cheerio.load(html);
  const id = $("body").attr("data-tmdb-id");
  if (!id) throw new Error("TMDb ID not found on page");
  return id;
}

interface PosterData {
  title: string;
  year: string;
  poster: string;
}

interface TmdbResponse {
  title: string;
  release_date: string;
  poster_path: string;
}

async function getTmdbData(tmdbId: string, apiKey: string): Promise<PosterData> {
  const res = await fetch(
    `https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${apiKey}`
  );
  const data = await res.json() as TmdbResponse;
  return {
    title: data.title,
    year: data.release_date.split("-")[0],
    poster: `https://image.tmdb.org/t/p/original${data.poster_path}`
  };
}

function getImageData(url: URL): PosterData {
  // We don't provide a way to describe the title or year for arbitrary image URLs, 
  // so we return empty strings for those fields.
  return {
    title: '',
    year: '',
    poster: url.href
  };
}

export async function getPosterData(url: URL, apiKey: string): Promise<PosterData> {
  if (url.host.startsWith("letterboxd.com") || url.host.startsWith("boxd.it")) {
    return getTmdbData(await getTmdbIdFromLetterboxd(url), apiKey);
  }
  else {
    return getImageData(url);
  }
}