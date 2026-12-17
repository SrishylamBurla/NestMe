// Do not clear data or redirect until the server has confirmed cookie removal.
export async function completeSignOut({ request, clearClient, navigate }) {
  await request();
  await clearClient();
  navigate();
}
