export async function getDatabase(): Promise<never> {
  throw new Error('SQLite is not used on web; localStorage adapter is active.');
}
