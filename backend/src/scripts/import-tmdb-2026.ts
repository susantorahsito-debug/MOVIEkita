import { importMoviesFromTmdb2026 } from '../modules/movies/tmdb.service';

async function main() {
  const limit = Number(process.argv[2] || 10);
  console.log(`Importing up to ${limit} movies released in 2026 from TMDB...`);
  const result = await importMoviesFromTmdb2026({ limit, createShowtimes: true });
  console.log(
    `TMDB 2026 import finished: ${result.importedCount} created, ${result.updatedCount} updated, ${result.showtimesCreated} showtimes created.`
  );
  console.log('Movies:', result.titles.join(', '));
}

main().catch((err) => {
  console.error('TMDB import failed:', err);
  process.exit(1);
});
