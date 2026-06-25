# Filmosaic

A simple film poster mosaic generator.

## Building and running

Running requires an API key for the [TMDb API](https://developer.themoviedb.org/docs/getting-started). This should be provided with the `FILMOSAIC_TMDB_API_KEY` environment variable.

Runs at `FILMOSAIC_PORT`, or `3890` by default.

### Docker Compose (preferred)

```yaml
services:
  filmosaic:
    container_name: filmosaic
    image: tartanllama/filmosaic:latest
    restart: unless-stopped
    ports:
      - 3890:3890
    environment:
      FILMOSAIC_TMDB_API_KEY=<your TMDb API key>
```

### Manually

```bash
$ export FILMOSAIC_TMDB_API_KEY=<your TMDb API key>
$ npm install
$ npm run build
$ npm run serve
```


