import { importMoviesFromTmdb2026 } from '../modules/movies/tmdb.service';

async function main() {
  const limit = Number(process.argv[2] || 12);
  console.log(`Importing up to ${limit} now_showing & coming_soon movies from TMDB...`);
  const result = await importMoviesFromTmdb2026({ limit, createShowtimes: true });
  console.log(
    `TMDB import finished: ${result.importedCount} created, ${result.updatedCount} updated (${result.nowShowingCount} now_showing, ${result.comingSoonCount} coming_soon), ${result.showtimesCreated} showtimes created.`
  );
  console.log('Movies:', result.titles.join(', '));
}

main().catch((err) => {
  console.error('TMDB import failed:', err);
  process.exit(1);
});
